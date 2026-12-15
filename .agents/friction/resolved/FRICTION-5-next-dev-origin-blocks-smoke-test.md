---
summary: Next.js blocked development resources during the browser smoke test
work-item: none
branch: a6a3685
environment: linux
agent: OpenCode, GPT-6.1 Sol
---
## Problem
The quest-sync browser smoke test loaded the page through a network address, but Next.js rejected development resources because the origin was not allowed. The page stayed on its loading state. Trying a loopback address produced the same result and cost two timed-out checks.
## Workaround
Opening the same development server through the localhost hostname loaded the quests and enabled interactive checks. No application configuration was changed.
## Suggested fix
Use a production build for network smoke tests, or explicitly allow the intended development origin when that configuration change is in scope.
## Resolution
Next.js 16 (`blockCrossSiteDEV` in `next/dist/server/lib/router-utils/block-cross-site-dev.js`) rejects cross-origin dev requests to `/_next/*` and `/__nextjs*` (including the `/_next/hmr` WebSocket upgrade, which browsers always send with an `Origin` header and which carries Next.js 16's React `debugChannel` stream) unless the request's `Origin` or `Referer` hostname is `localhost`, `**.localhost`, listed in `allowedDevOrigins`, or passed via `--hostname`. Because `next.config.ts` did not configure `allowedDevOrigins`, opening `npm run dev` on `127.0.0.1`, `[::1]`, or the `Network` LAN URL caused Next.js to reject `/_next/hmr`, stopping React from finishing hydration and leaving the homepage stuck on its loading state.

Fixed in two places:
- Added `allowedDevOrigins: ["127.0.0.1", "[::1]"]` to `next.config.ts` so loopback IP smoke tests work out of the box without hardcoding machine-specific LAN addresses in a public repository.
- Updated `docs/quest-sync-agent-prompt.md` Validation step 3 to instruct opening Next.js's `Local` URL (`http://localhost:<port>`, with `127.0.0.1` and `[::1]` allowed), avoiding the `Network` LAN URL against `npm run dev`, and using a production build (`npm run build && npm run start`) or `npm run dev -- --hostname <host>` if a network address is needed.

Verified in headless Chromium against `npm run dev`:
- Before the change (`master`), `http://localhost:<port>/calendar` hydrated with 0 console errors, whereas `http://127.0.0.1:<port>/calendar`, `http://[::1]:<port>/calendar`, and the LAN URL all logged `Blocked cross-origin request to Next.js dev resource /_next/hmr`, failed WebSocket handshakes with `net::ERR_INVALID_HTTP_RESPONSE`, and never hydrated.
- After the change, `http://localhost:<port>/calendar`, `http://127.0.0.1:<port>/calendar`, and `http://[::1]:<port>/calendar` all hydrated with 0 console errors and 0 server warnings. Unconfigured LAN URLs remain blocked on `npm run dev`, while both `npm run dev -- --hostname <host>` and `npm run build && npm run start` hydrated cleanly on the LAN URL.
