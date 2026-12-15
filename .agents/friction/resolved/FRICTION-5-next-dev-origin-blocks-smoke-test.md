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
Next.js 16 (`blockCrossSiteDEV` in `next/dist/server/lib/router-utils/block-cross-site-dev.js`) rejects `/_next/*` development resource requests with `403 Unauthorized` unless the request's `Origin` or `Referer` host is `localhost`, `**.localhost`, listed in `allowedDevOrigins`, or passed via `--hostname`. Because `next.config.ts` did not configure `allowedDevOrigins`, both loopback IP addresses (`127.0.0.1` and `[::1]`) and the `Network` LAN URL printed by `next dev` were rejected, leaving client bundles unloaded.

Fixed in two places:
- Added `allowedDevOrigins: ["127.0.0.1", "[::1]"]` to `next.config.ts` so loopback IP smoke tests work out of the box without hardcoding machine-specific LAN addresses in a public repository.
- Updated `docs/quest-sync-agent-prompt.md` Validation step 3 to instruct opening Next.js's `Local` URL (`http://localhost:<port>`, with `127.0.0.1` and `[::1]` allowed), avoiding the `Network` LAN URL against `next dev`, and using a production build (`npm run build && npm run start`) or `next dev --hostname <host>` if a network address is needed.

Verified against `next dev --turbopack`: before the change, requests for `/_next/static/*` JS chunks with `Origin` or `no-cors`/`Referer` headers from `127.0.0.1` and `[::1]` returned `403`; after the change, both returned `200`, while unconfigured non-loopback hosts still returned `403` (and passing `--hostname <host>` allowed that host).
