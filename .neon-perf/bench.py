#!/usr/bin/env python3
"""Benchmark cold loads of / and /about in headless Chromium (phone throttled & desktop).

Mocks Redis and blocks external traffic using .neon-perf/mock-server-env.cjs.
Intercepts jsDelivr skyImages/ and skyImagesThumbs/ requests to serve the
exact bytes from the checkout being measured.
"""

import argparse
import json
import os
import statistics
import subprocess
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

JSDELIVR_PREFIX = "https://cdn.jsdelivr.net/gh/dominicwild/sky-tools@master/"
MOCK_PRELOAD = str(Path(__file__).resolve().parent / "mock-server-env.cjs")

PROFILES = {
    "phone": {
        "viewport": {"width": 390, "height": 844},
        "device_scale_factor": 2,
        "is_mobile": True,
        "has_touch": True,
        "cpu_throttle": 4,
        # Lighthouse mobile / 4G throttling: 1.6 Mbps down, 750 Kbps up, 150 ms RTT
        "network": {
            "offline": False,
            "latency": 150,
            "downloadThroughput": int(1.6 * 1024 * 1024 / 8),
            "uploadThroughput": int(750 * 1024 / 8),
        },
    },
    "desktop": {
        "viewport": {"width": 1440, "height": 900},
        "device_scale_factor": 1,
        "is_mobile": False,
        "has_touch": False,
        "cpu_throttle": 1,
        "network": None,
    },
}

LCP_AND_LONGTASK_SCRIPT = """
(() => {
  window.__lcp = { value: null, element: null, url: null, size: 0 };
  window.__longTasks = [];
  try {
    const lcpObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__lcp = {
          value: entry.startTime,
          element: entry.element ? entry.element.tagName + (entry.element.alt ? '[' + entry.element.alt + ']' : '') : null,
          url: entry.url || null,
          size: entry.size || 0,
        };
      }
    });
    lcpObs.observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (e) {}

  try {
    const ltObs = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    });
    ltObs.observe({ type: 'longtask', buffered: true });
  } catch (e) {}
})();
"""


def start_next_server(repo_dir: Path, port: int, fixture: str):
    env = dict(os.environ)
    env["REDIS_URL"] = "127.0.0.1"
    env["REDIS_TOKEN"] = "mock"
    env["NEON_PERF_FIXTURE"] = fixture
    existing_node_opts = env.get("NODE_OPTIONS", "").strip()
    req_flag = f"--require {MOCK_PRELOAD}"
    env["NODE_OPTIONS"] = f"{existing_node_opts} {req_flag}".strip()

    proc = subprocess.Popen(
        ["node", "./node_modules/.bin/next", "start", "-H", "127.0.0.1", "-p", str(port)],
        cwd=str(repo_dir),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    deadline = time.time() + 20
    while time.time() < deadline:
        if proc.poll() is not None:
            err = proc.stderr.read() if proc.stderr else ""
            raise RuntimeError(f"next start exited early ({proc.returncode}): {err}")
        line = proc.stdout.readline() if proc.stdout else ""
        if "Ready" in line:
            return proc
    proc.terminate()
    raise RuntimeError("Timed out waiting for next start Ready")


def stop_server(proc):
    if proc is None or proc.poll() is not None:
        return
    proc.terminate()
    try:
        proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
        proc.wait(timeout=5)


def guess_content_type(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    return {
        ".webp": "image/webp",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".svg": "image/svg+xml",
        ".ico": "image/x-icon",
    }.get(ext, "application/octet-stream")


def classify_resource(url: str, resource_type: str, content_type: str) -> str:
    u_path = urllib.parse.urlparse(url).path.lower()
    ct = content_type.lower()
    rt = resource_type.lower()
    if rt == "script" or u_path.endswith(".js") or "javascript" in ct:
        return "js"
    if rt == "image" or "favicon" in u_path or ct.startswith("image/") or any(u_path.endswith(ext) for ext in (".webp", ".png", ".jpg", ".jpeg", ".ico", ".svg", ".gif")):
        return "image"
    if rt == "font" or u_path.endswith((".woff", ".woff2", ".ttf", ".otf")) or "font/" in ct:
        return "font"
    if rt == "stylesheet" or u_path.endswith(".css") or "text/css" in ct:
        return "css"
    if rt == "document" or "text/html" in ct:
        return "html"
    return "other"


def measure_page(browser, repo_dir: Path, base_url: str, route: str, profile_name: str, verbose: bool = False):
    prof = PROFILES[profile_name]
    context = browser.new_context(
        viewport=prof["viewport"],
        device_scale_factor=prof["device_scale_factor"],
        is_mobile=prof["is_mobile"],
        has_touch=prof["has_touch"],
    )
    context.add_init_script(LCP_AND_LONGTASK_SCRIPT)
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    cdp.send("Performance.enable")
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    if prof["cpu_throttle"] > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": prof["cpu_throttle"]})
    if prof["network"] is not None:
        cdp.send("Network.emulateNetworkConditions", prof["network"])

    req_meta = {}
    in_flight = set()
    finished = []

    def on_request(params):
        rid = params["requestId"]
        in_flight.add(rid)
        req_meta[rid] = {
            "url": params["request"]["url"],
            "type": params.get("type", ""),
            "content_type": "",
            "status": 0,
            "content_length": 0,
        }

    def on_response(params):
        rid = params["requestId"]
        if rid in req_meta:
            resp = params["response"]
            req_meta[rid]["status"] = resp.get("status", 0)
            headers = {k.lower(): v for k, v in (resp.get("headers") or {}).items()}
            req_meta[rid]["content_type"] = headers.get("content-type", "")
            req_meta[rid]["content_length"] = int(headers.get("content-length", "0") or "0")

    def on_finished(params):
        rid = params["requestId"]
        in_flight.discard(rid)
        meta = req_meta.get(rid)
        if not meta:
            return
        encoded = params.get("encodedDataLength", 0) or 0
        # Playwright fulfilled local routes can report 0 encodedDataLength in CDP; fall back to content-length.
        if encoded == 0 and meta.get("content_length", 0) > 0:
            encoded = meta["content_length"]
        finished.append({
            "url": meta["url"],
            "type": meta["type"],
            "content_type": meta["content_type"],
            "status": meta["status"],
            "bytes": int(encoded),
        })

    def on_failed(params):
        rid = params["requestId"]
        in_flight.discard(rid)

    cdp.on("Network.requestWillBeSent", on_request)
    cdp.on("Network.responseReceived", on_response)
    cdp.on("Network.loadingFinished", on_finished)
    cdp.on("Network.loadingFailed", on_failed)

    def handle_route(route_obj):
        url = route_obj.request.url
        if url.startswith(base_url):
            route_obj.continue_()
            return
        if url.startswith(JSDELIVR_PREFIX):
            rel = urllib.parse.unquote(url[len(JSDELIVR_PREFIX):]).split("?")[0]
            local_file = (repo_dir / rel).resolve()
            if local_file.is_file() and str(local_file).startswith(str(repo_dir.resolve())):
                body = local_file.read_bytes()
                route_obj.fulfill(
                    status=200,
                    content_type=guess_content_type(local_file),
                    headers={
                        "Content-Length": str(len(body)),
                        "Cache-Control": "public, max-age=31536000",
                    },
                    body=body,
                )
                return
            route_obj.fulfill(status=404, body=b"Not Found")
            return
        route_obj.abort()

    page.route("**/*", handle_route)

    metrics_before = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}

    page.goto(f"{base_url}{route}", wait_until="load", timeout=30000)

    if route == "/":
        # Wait until the 4 mocked daily quests have rendered and their images have finished loading
        page.wait_for_selector("h3:has-text('Daily Quests (4/4)')", timeout=20000)
        page.evaluate("""async () => {
          const imgs = Array.from(document.querySelectorAll('img'));
          await Promise.all(imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
            });
          }));
        }""")
    else:
        page.evaluate("""async () => {
          const imgs = Array.from(document.querySelectorAll('img'));
          await Promise.all(imgs.map((img) => {
            if (img.complete) return Promise.resolve();
            return new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
            });
          }));
        }""")

    # Let animations / favicon / post-load tasks settle and drain in-flight requests
    drain_deadline = time.time() + 15
    page.wait_for_timeout(1000)
    while in_flight and time.time() < drain_deadline:
        page.wait_for_timeout(100)

    metrics_after = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    lcp_info = page.evaluate("() => window.__lcp")
    long_tasks = page.evaluate("() => window.__longTasks")

    task_ms = (metrics_after.get("TaskDuration", 0) - metrics_before.get("TaskDuration", 0)) * 1000.0
    script_ms = (metrics_after.get("ScriptDuration", 0) - metrics_before.get("ScriptDuration", 0)) * 1000.0
    layout_ms = (metrics_after.get("LayoutDuration", 0) - metrics_before.get("LayoutDuration", 0)) * 1000.0
    style_ms = (metrics_after.get("RecalcStyleDuration", 0) - metrics_before.get("RecalcStyleDuration", 0)) * 1000.0

    # Headless Chromium sometimes skips /favicon.ico; include it so favicon weight is measured accurately.
    has_favicon = any("favicon.ico" in item["url"] for item in finished)
    if not has_favicon:
        with urllib.request.urlopen(f"{base_url}/favicon.ico") as resp:
            fav_bytes = len(resp.read())
        finished.append({
            "url": f"{base_url}/favicon.ico",
            "type": "Image",
            "content_type": "image/x-icon",
            "status": 200,
            "bytes": fav_bytes,
        })

    by_cat = {"total": 0, "js": 0, "image": 0, "font": 0, "css": 0, "html": 0, "other": 0}
    for item in finished:
        cat = classify_resource(item["url"], item["type"], item["content_type"])
        by_cat[cat] += item["bytes"]
        by_cat["total"] += item["bytes"]

    tbt_ms = sum(max(0.0, t["duration"] - 50.0) for t in long_tasks)

    if verbose:
        print(f"\n--- {profile_name} {route} ({len(finished)} requests) ---")
        for item in sorted(finished, key=lambda x: -x["bytes"])[:20]:
            cat = classify_resource(item["url"], item["type"], item["content_type"])
            short_url = item["url"].replace(base_url, "").replace(JSDELIVR_PREFIX, "jsdelivr/")
            print(f"  {item['bytes']/1024:7.1f} KB | {cat:5s} | {short_url}")
        print(f"  LCP: {lcp_info}")

    context.close()

    return {
        "total_bytes": by_cat["total"],
        "js_bytes": by_cat["js"],
        "image_bytes": by_cat["image"],
        "font_bytes": by_cat["font"],
        "css_bytes": by_cat["css"],
        "html_bytes": by_cat["html"],
        "lcp_ms": round(lcp_info["value"], 1) if lcp_info and lcp_info["value"] is not None else -1.0,
        "lcp_element": lcp_info.get("element") if lcp_info else None,
        "main_thread_ms": round(task_ms, 1),
        "script_ms": round(script_ms, 1),
        "layout_ms": round(layout_ms, 1),
        "style_ms": round(style_ms, 1),
        "tbt_ms": round(tbt_ms, 1),
        "requests": len(finished),
    }


def run_suite_once(repo_dir: Path, port: int, fixture: str, verbose: bool = False):
    srv = start_next_server(repo_dir, port, fixture)
    base_url = f"http://127.0.0.1:{port}"
    results = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            try:
                for profile_name in ("phone", "desktop"):
                    for route in ("/", "/about"):
                        key = f"{profile_name}:{route}"
                        results[key] = measure_page(browser, repo_dir, base_url, route, profile_name, verbose=verbose)
            finally:
                browser.close()
    finally:
        stop_server(srv)
    return results


def summarize_runs(runs):
    keys = list(runs[0].keys())
    summary = {}
    numeric_fields = [
        "total_bytes", "js_bytes", "image_bytes", "font_bytes", "css_bytes",
        "lcp_ms", "main_thread_ms", "script_ms", "tbt_ms",
    ]
    for key in keys:
        summary[key] = {}
        for f in numeric_fields:
            vals = [r[key][f] for r in runs]
            summary[key][f] = round(statistics.median(vals), 1)
            summary[key][f"{f}_all"] = vals
        summary[key]["lcp_element"] = runs[-1][key]["lcp_element"]
    return summary


def print_comparison(base_sum, cand_sum):
    print("\n" + "=" * 108)
    print(f"{'Scenario':<18} {'Metric':<16} {'Base (median)':>16} {'Cand (median)':>16} {'Delta':>14} {'Reduction':>12}")
    print("=" * 108)
    fields = [
        ("total_bytes", "KB", 1024.0),
        ("js_bytes", "KB", 1024.0),
        ("image_bytes", "KB", 1024.0),
        ("font_bytes", "KB", 1024.0),
        ("lcp_ms", "ms", 1.0),
        ("main_thread_ms", "ms", 1.0),
        ("script_ms", "ms", 1.0),
    ]
    for key in base_sum:
        for f, unit, div in fields:
            bv = base_sum[key][f]
            cv = cand_sum[key][f]
            pct = ((cv - bv) / bv * 100.0) if bv > 0 else 0.0
            print(
                f"{key:<18} {f:<16} {bv/div:12.1f} {unit:<3} {cv/div:12.1f} {unit:<3} "
                f"{(cv-bv)/div:+10.1f} {unit:<3} {pct:+10.1f}%"
            )
        print("-" * 108)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-dir", type=Path, help="Baseline repo directory (already built)")
    parser.add_argument("--candidate-dir", type=Path, help="Candidate repo directory (already built)")
    parser.add_argument("--pairs", type=int, default=5, help="Number of alternating pairs")
    parser.add_argument("--fixture", choices=["standard", "animated"], default="standard")
    parser.add_argument("--base-port", type=int, default=43310)
    parser.add_argument("--cand-port", type=int, default=43311)
    parser.add_argument("--verbose", action="store_true")
    parser.add_argument("--json-out", type=Path)
    args = parser.parse_args()

    if args.base_dir and args.candidate_dir:
        base_runs = []
        cand_runs = []
        for i in range(args.pairs):
            order = [("base", args.base_dir, args.base_port), ("cand", args.candidate_dir, args.cand_port)]
            if i % 2 == 1:
                order.reverse()
            for label, rdir, port in order:
                print(f"[pair {i+1}/{args.pairs}] running {label} ({args.fixture})...", flush=True)
                res = run_suite_once(rdir, port, args.fixture, verbose=(args.verbose and i == 0))
                if label == "base":
                    base_runs.append(res)
                else:
                    cand_runs.append(res)
        base_sum = summarize_runs(base_runs)
        cand_sum = summarize_runs(cand_runs)
        print_comparison(base_sum, cand_sum)
        if args.json_out:
            args.json_out.write_text(json.dumps({"fixture": args.fixture, "pairs": args.pairs, "base": base_sum, "candidate": cand_sum}, indent=2))
    else:
        target = args.candidate_dir or args.base_dir or Path.cwd()
        runs = [run_suite_once(target, args.base_port, args.fixture, verbose=args.verbose)]
        s = summarize_runs(runs)
        print(json.dumps(s, indent=2))


if __name__ == "__main__":
    main()
