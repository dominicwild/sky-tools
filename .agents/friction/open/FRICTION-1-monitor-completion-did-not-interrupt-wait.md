---
summary: Deployment monitor completion did not interrupt the agent wait
work-item: none
branch: 8d778f1
environment: linux
agent: Codex, GPT-6.2 Sol
---
## Problem
A quest-sync re-check used codex-monitor to await its production deployment, then called clock.sleep for the monitor's ten-minute limit. The deployment succeeded after about 32 seconds. Its completion message was persisted in the agent's Crosstalk inbox, but did not interrupt clock.sleep, delaying final verification by about nine minutes.
## Workaround
Read the monitor status and log, then retrieve the persisted completion message from the Crosstalk inbox. For the remaining deployment, keep the waiting command attached to an execution session and wait for its completion through write_stdin.
## Suggested fix
Ensure monitor messages delivered through Crosstalk interrupt an active Codex tool wait, or document that this wake route only resumes an idle turn.
## Investigation
**Cause:** The failure lies outside this repository, in the interaction between `codex-monitor`, Crosstalk inbox delivery, and Codex's `clock.sleep` tool wait. As recorded in the problem report, the deployment monitor finished and wrote its completion message to the agent's Crosstalk inbox, but that delivery did not interrupt an in-flight `clock.sleep` call, leaving the agent blocked until the full sleep duration expired.

**Evidence:** Searched `sky-tools` for `codex-monitor`, `crosstalk`, `clock.sleep`, `write_stdin`, and deployment-wait helpers. None live in this repository; the only mentions are this friction file and the verification note citing it in `docs/automation-notes.md`. `docs/quest-sync-agent-prompt.md` (Commit and push, step 6) only instructs checking GitHub deployment status via `gh api repos/dominicwild/sky-tools/deployments` and does not prescribe `codex-monitor` or `clock.sleep`. The external Crosstalk and `codex-monitor` implementation could not be inspected from within this repository's scope.

**Exact change and where:** Outside `sky-tools`, in the external Crosstalk / `codex-monitor` tooling and `crosstalk` skill:
1. Inspect the Crosstalk wake-up delivery path used by `codex-monitor` and either interrupt an active `clock.sleep` wait when a Crosstalk inbox message arrives, or avoid using `clock.sleep` while waiting for Crosstalk notifications.
2. In the `crosstalk` skill documentation for `codex-monitor`, document the verified wake-up behaviour explicitly (whether inbox delivery only resumes an idle turn) and specify the supported wait pattern (ending the turn to wait, or keeping the polling command attached to an execution session and waiting via `write_stdin`).
