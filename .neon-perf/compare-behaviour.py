#!/usr/bin/env python3
"""Verify functional and visual parity between base (master) and candidate builds.

Compares on identical inputs (mocked Redis + local jsDelivr skyImages):
- Visible text, headings, links, and metadata on /, /about, and /calendar (phone & desktop)
- Interactive search results (default focus list, exact, multi-word, typo, empty state)
- Quest card removal and re-adding from search
- VisualGuideDialog opening with full-resolution skyImages/<file>.webp (identical URL & natural size)
- VideoGuideDialog opening with identical media URL
- Theme toggle (day <-> night)
- Screenshots saved for visual comparison at phone (390x844) and desktop (1440x900)
"""

import argparse
import json
import os
import subprocess
import sys
import time
import urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright

JSDELIVR_PREFIX = "https://cdn.jsdelivr.net/gh/dominicwild/sky-tools@master/"
MOCK_PRELOAD = str(Path(__file__).resolve().parent / "mock-server-env.cjs")

SEARCH_QUERIES = [
    "",
    "meditate",
    "provking performer",
    "lights brook",
    "zzzqqqnotfound",
]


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


def make_route_handler(repo_dir: Path, base_url: str):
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
                    content_type="image/webp",
                    headers={"Content-Length": str(len(body))},
                    body=body,
                )
                return
            route_obj.fulfill(status=404, body=b"Not Found")
            return
        route_obj.abort()
    return handle_route


def snapshot_page_state(page):
    return page.evaluate("""() => {
      const normalize = (s) => (s || '').replace(/\\s+/g, ' ').trim();
      const headings = Array.from(document.querySelectorAll('h1, h2, h3')).map((el) => ({
        tag: el.tagName,
        text: normalize(el.textContent),
      }));
      const links = Array.from(document.querySelectorAll('a')).map((a) => ({
        href: a.getAttribute('href'),
        text: normalize(a.textContent),
        ariaLabel: a.getAttribute('aria-label'),
      }));
      const imgs = Array.from(document.querySelectorAll('img')).map((img) => ({
        alt: img.alt,
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      }));
      const meta = {
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.getAttribute('content') || null,
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute('content') || null,
        twitterImage: document.querySelector('meta[name="twitter:image"]')?.getAttribute('content') || null,
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null,
        jsonLd: document.querySelector('script[type="application/ld+json"]')?.textContent || null,
      };
      return {
        bodyText: normalize(document.body.innerText),
        headings,
        links,
        brokenImages: imgs.filter((i) => !i.complete || i.naturalWidth === 0),
        imageAlts: imgs.map((i) => i.alt),
        meta,
      };
    }""")


def collect_behaviour(repo_dir: Path, port: int, label: str, fixture: str, screenshots_dir: Path | None):
    srv = start_next_server(repo_dir, port, fixture)
    base_url = f"http://127.0.0.1:{port}"
    report = {"pages": {}, "interactions": {}, "errors": []}

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            try:
                viewports = [
                    ("phone", {"width": 390, "height": 844}),
                    ("desktop", {"width": 1440, "height": 900}),
                ]
                for vp_name, vp in viewports:
                    for route in ("/", "/about", "/calendar"):
                        ctx = browser.new_context(viewport=vp)
                        page = ctx.new_page()
                        page.on("pageerror", lambda e: report["errors"].append(f"{vp_name}:{route} pageerror: {e}"))
                        page.route("**/*", make_route_handler(repo_dir, base_url))
                        page.goto(f"{base_url}{route}", wait_until="load", timeout=20000)
                        if route == "/":
                            page.wait_for_selector("h3:has-text('Daily Quests (4/4)')", timeout=15000)
                        page.evaluate("""async () => {
                          await Promise.all(Array.from(document.querySelectorAll('img')).map((img) =>
                            img.complete ? Promise.resolve() : new Promise((r) => {
                              img.addEventListener('load', r, {once: true});
                              img.addEventListener('error', r, {once: true});
                            })
                          ));
                        }""")
                        page.wait_for_timeout(900)
                        key = f"{vp_name}:{route}"
                        report["pages"][key] = snapshot_page_state(page)
                        if screenshots_dir is not None:
                            safe_route = "home" if route == "/" else route.strip("/")
                            page.screenshot(
                                path=str(screenshots_dir / f"{label}-{vp_name}-{safe_route}.png"),
                                full_page=False,
                            )
                        ctx.close()

                # Interactive checks on / (desktop)
                ctx = browser.new_context(viewport={"width": 1440, "height": 900})
                page = ctx.new_page()
                page.on("pageerror", lambda e: report["errors"].append(f"interactive pageerror: {e}"))
                page.route("**/*", make_route_handler(repo_dir, base_url))
                page.goto(f"{base_url}/", wait_until="load", timeout=20000)
                page.wait_for_selector("h3:has-text('Daily Quests (4/4)')", timeout=15000)
                page.wait_for_timeout(500)

                # 1. Search queries
                search_input = page.locator("#quest-search")
                search_results = {}
                for q in SEARCH_QUERIES:
                    search_input.click()
                    search_input.fill(q)
                    # Allow lazy search module (on candidate) to load if needed
                    if q == "zzzqqqnotfound":
                        page.wait_for_selector("text=No quest found.", timeout=5000)
                    else:
                        page.wait_for_selector("#search-container .space-y-1 > div", timeout=5000)
                    page.wait_for_timeout(150)
                    items = page.evaluate("""() => {
                      const empty = document.querySelector('#search-container [role="status"]');
                      if (empty) return ['EMPTY:' + empty.textContent.replace(/\\s+/g, ' ').trim()];
                      return Array.from(document.querySelectorAll('#search-container .space-y-1 > div')).map((row) =>
                        row.querySelector('p')?.textContent?.replace(/\\s+/g, ' ').trim() || ''
                      );
                    }""")
                    search_results[q] = items
                search_input.fill("")
                page.mouse.click(10, 10)
                page.wait_for_timeout(200)
                report["interactions"]["search"] = search_results

                # 2. Visual guide dialog must open full-resolution skyImages/<file>.webp
                first_guide_container = page.locator("img[alt^='Visual guide for']").first.locator("..")
                first_guide_container.click()
                page.wait_for_selector("[role='dialog'] img", timeout=5000)
                page.evaluate("""async () => {
                  const img = document.querySelector("[role='dialog'] img");
                  if (img && !img.complete) {
                    await new Promise((r) => {
                      img.addEventListener('load', r, {once: true});
                      img.addEventListener('error', r, {once: true});
                    });
                  }
                }""")
                dialog_visual = page.evaluate("""() => {
                  const img = document.querySelector("[role='dialog'] img");
                  return img ? { src: img.getAttribute('src'), naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight } : null;
                }""")
                report["interactions"]["visual_dialog"] = dialog_visual
                page.keyboard.press("Escape")
                page.wait_for_timeout(250)

                # 3. Video guide dialog
                page.locator("button:has-text('Video Guide')").first.click()
                page.wait_for_selector("[role='dialog']", timeout=5000)
                page.wait_for_timeout(200)
                dialog_video = page.evaluate("""() => {
                  const v = document.querySelector("[role='dialog'] video");
                  const f = document.querySelector("[role='dialog'] iframe");
                  return {
                    tag: v ? 'video' : f ? 'iframe' : null,
                    src: v ? v.getAttribute('src') : f ? f.getAttribute('src') : null,
                  };
                }""")
                report["interactions"]["video_dialog"] = dialog_video
                page.keyboard.press("Escape")
                page.wait_for_timeout(250)

                # 4. Remove one quest, then re-add from search
                remove_btn = page.locator("div.grid > div").first.locator("button").last
                remove_btn.click()
                page.wait_for_selector("h3:has-text('Daily Quests (3/4)')", timeout=5000)
                search_input.click()
                search_input.fill("Forge a candle")
                page.wait_for_selector("#search-container .space-y-1 > div", timeout=5000)
                page.locator("#search-container .space-y-1 > div").first.dispatch_event("pointerdown")
                page.wait_for_selector("h3:has-text('Daily Quests (4/4)')", timeout=5000)
                report["interactions"]["add_remove_ok"] = True

                # 5. Theme toggle
                before_dark = page.evaluate("() => document.documentElement.classList.contains('dark')")
                page.locator("button[aria-label='Switch to night theme']").click()
                page.wait_for_timeout(300)
                after_dark = page.evaluate("() => document.documentElement.classList.contains('dark')")
                if screenshots_dir is not None:
                    page.wait_for_timeout(1000)
                    page.screenshot(path=str(screenshots_dir / f"{label}-desktop-home-dark.png"), full_page=False)
                report["interactions"]["theme_toggle"] = {"before": before_dark, "after": after_dark}

                ctx.close()
            finally:
                browser.close()
    finally:
        stop_server(srv)

    return report


def compare_reports(base, cand):
    diffs = []
    if base["errors"]:
        diffs.append(f"Base had errors: {base['errors']}")
    if cand["errors"]:
        diffs.append(f"Candidate had errors: {cand['errors']}")

    for key in sorted(set(base["pages"]) | set(cand["pages"])):
        bp = base["pages"].get(key)
        cp = cand["pages"].get(key)
        if bp != cp:
            for field in ("bodyText", "headings", "links", "brokenImages", "imageAlts", "meta"):
                if bp.get(field) != cp.get(field):
                    diffs.append(
                        f"Page {key} mismatch in {field}:\n"
                        f"  BASE: {json.dumps(bp.get(field))[:400]}\n"
                        f"  CAND: {json.dumps(cp.get(field))[:400]}"
                    )

    for key in sorted(set(base["interactions"]) | set(cand["interactions"])):
        if base["interactions"].get(key) != cand["interactions"].get(key):
            diffs.append(
                f"Interaction {key} mismatch:\n"
                f"  BASE: {json.dumps(base['interactions'].get(key))}\n"
                f"  CAND: {json.dumps(cand['interactions'].get(key))}"
            )

    return diffs


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-dir", type=Path, required=True)
    parser.add_argument("--candidate-dir", type=Path, required=True)
    parser.add_argument("--fixture", choices=["standard", "animated"], default="standard")
    parser.add_argument("--base-port", type=int, default=43320)
    parser.add_argument("--cand-port", type=int, default=43321)
    parser.add_argument("--screenshots-dir", type=Path, default=None)
    args = parser.parse_args()

    if args.screenshots_dir:
        args.screenshots_dir.mkdir(parents=True, exist_ok=True)

    print("Collecting base behaviour...", flush=True)
    base_report = collect_behaviour(args.base_dir, args.base_port, "base", args.fixture, args.screenshots_dir)
    print("Collecting candidate behaviour...", flush=True)
    cand_report = collect_behaviour(args.candidate_dir, args.cand_port, "cand", args.fixture, args.screenshots_dir)

    diffs = compare_reports(base_report, cand_report)
    if diffs:
        print("\nBEHAVIOUR COMPARISON FAILED:")
        for d in diffs:
            print("-", d)
        sys.exit(1)

    print("\nBEHAVIOUR COMPARISON PASSED: 100% parity across all pages, metadata, links, search queries, dialogs, and theme toggle.")
    print(f"  Pages checked: {list(base_report['pages'].keys())}")
    print(f"  Visual dialog (full-res): {cand_report['interactions']['visual_dialog']}")
    print(f"  Video dialog: {cand_report['interactions']['video_dialog']}")


if __name__ == "__main__":
    main()
