---
summary: The existing development server stopped responding during smoke testing
work-item: none
branch: d7009e3
environment: linux
agent: OpenCode, GPT-6.1 Sol
---
## Problem
The quest-sync smoke test reused an existing development server. Its first page loaded, but after the data update a reload stopped responding, browser commands timed out and a direct HTTP request received no bytes within 30 seconds. Its log showed write EPIPE errors: the earlier run had exited, leaving the server's output pipe without a reader. Browser diagnostics passed, and production remained accessible. Attempts to start another development server were blocked by the existing server lock. Recovery cost several minutes.
## Workaround
Leave the pre-existing server untouched, as required by the sync instructions. Run `npm run build`, then `npm run start` on a spare port for smoke testing, and stop only that temporary server. This Next.js version keeps development output under `.next/dev` and production output under `.next`, so the build does not overwrite the existing development server's files.
