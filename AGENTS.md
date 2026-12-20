# Decision records

`docs/decisions/` holds one file per decision. The decision records are binding; read the ones that touch your task before changing anything. Add or supersede a record when a decision is made or reversed, never per code change; superseding means a new record plus marking the old one superseded. Title each record with the rule it sets, so its file name alone shows what it governs. Get decision record numbers from `pnpm decision-id` (`pnpm decision-id 3` for three). Never pick a number yourself. Keep four-digit numbers in filenames.

# Operating principles

When preserving motion, track the same visible feature over a fixed time and compare its travel with the original. Comparing whole frames alone missed a slowdown in the night sky because even a stationary star can twinkle.

# Friction log

This repo is public: leave out machine names, IP addresses and local paths.

Log tooling, environment, test, documentation or instruction problems that cost real time, block you or need a workaround. Exclude ordinary bugs in the feature you are building.
Search `.agents/friction/open/` first, then `resolved/`, for the same problem. Re-check recorded workarounds before relying on them.
If it is in `open/`, add one line to the end of its `## Also seen` section, creating the heading at the end of the file if missing, without restating the problem: `- WORK-<number> or none · branch · environment · harness and model · +1 or a few words of context`.
For example: `- WORK-140 · work-140-other-branch · linux · Codex, GPT-6.1 Terra · +1`.
If it is in `resolved/`, it has come back: move it to `open/` with `git mv`, delete the whole `## Resolution` section and add the sighting as above.
For a new problem, get a number from `npm run friction-id`; never invent one. If it fails, including when offline or unable to push to `origin`, or if your task does not allow writing files or pushing, do not file: describe the problem in your final message instead.
Write `.agents/friction/open/FRICTION-<number>-<short-slug>.md`; use lowercase letters, digits and hyphens in the slug. The header has exactly these five keys, one non-empty line each. `branch` is your current branch, or the short commit id on a detached checkout; `agent` is your harness and model.

```markdown
---
summary: The test database could not start
work-item: WORK-123
branch: work-123-short-name
environment: linux
agent: Claude Code, Opus 5.5
---
## Problem
What you were doing, what stopped you and what it cost.
## Workaround
What got you past it, or None found.
```

Use `none` without a work item. Environments: `wsl` is Linux inside Windows; `ephemeral` is a throwaway cloud or CI sandbox; `linux` is any other Linux machine; `mac` is macOS; `windows` is Windows outside WSL.
Optional `## Suggested fix` records what would have prevented it. Write like a ticket. Include no secrets, tokens, personal or customer data: git history is permanent.
Run `npm run friction:check` before committing and commit the file with the rest of your work. If you are not committing, say in your final message that the file is uncommitted.
Do not fix the root cause unless it is part of your task. A separate triage pass handles fixes and moves files to `resolved/` with a `## Resolution` explaining the fix or rejection.
