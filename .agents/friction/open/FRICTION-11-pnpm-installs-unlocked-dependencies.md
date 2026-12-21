---
summary: Claiming a decision number replaced the locked npm dependencies
work-item: none
branch: feat/seasonal-skies
environment: linux
agent: Codex, GPT-6.3 Astra
---
## Problem
Running `pnpm decision-id` with pnpm 12.21 automatically installed packages before running the script. It wrote a new pnpm lockfile and changed Next.js from the npm lockfile's 16.4.6 to 16.5.3. A build at that point would have tested the wrong versions.
## Workaround
Removed the newly generated lockfile, ran `npm ci --include=dev` and verified that the installed Next.js version matched the npm lockfile.
