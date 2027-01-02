---
summary: Inconsistent browser launch arguments replaced the active page with a blank tab
work-item: none
branch: d729552
environment: linux
agent: Codex, GPT-6
---
## Problem
The quest-sync smoke test opened the application successfully with explicit Chromium launch arguments. Later agent-browser commands omitted those arguments and inspected a blank tab instead. The application had rendered successfully, so diagnosing the changed browser session cost several minutes.
## Workaround
Pass the same AGENT_BROWSER_ARGS value to every command in the session. Reopening the application with consistent arguments restored the interactive smoke test.

## Also seen
- none · 5a2db30 · linux · Codex, GPT-6 · Unsupported wait --state option was interpreted as a browser state file; reopen the app and refresh references.
