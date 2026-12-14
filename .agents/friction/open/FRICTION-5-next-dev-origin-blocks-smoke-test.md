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
