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
**Cause:** The failure lies outside this repository, in the interaction between `codex-monitor`, Crosstalk inbox delivery, and Codex's `clock.sleep` tool wait. When a background deployment monitor finishes and persists a completion message to the agent's Crosstalk inbox, that delivery does not interrupt an in-flight `clock.sleep` tool call (Crosstalk wakeups only resume an idle turn), so the agent remains blocked until the full sleep duration expires.

**Evidence:** Searched the repository for `codex-monitor`, `crosstalk`, `clock.sleep`, and deployment-wait helpers. None exist in `sky-tools`; the only references are this friction record and the verification note citing it in `docs/automation-notes.md`. `docs/quest-sync-agent-prompt.md` (Commit and push, step 6) only instructs checking GitHub deployment status via `gh api repos/dominicwild/sky-tools/deployments` and does not prescribe `codex-monitor` or `clock.sleep`.

**Exact change and where:** Outside `sky-tools`, in the Crosstalk / `codex-monitor` harness tooling and the `crosstalk` skill:
1. In the Crosstalk Codex wake-up delivery path (where `codex-monitor` notifies a waiting Codex session), either interrupt/abort an active `clock.sleep` call when a Crosstalk inbox message arrives, or avoid blocking with `clock.sleep` when waiting on a Crosstalk notification.
2. In the `crosstalk` skill documentation for `codex-monitor`, state explicitly that Crosstalk inbox wakeups only resume an idle turn and that active Codex sessions should either end their turn to wait or keep the polling command attached to an execution session and wait via `write_stdin`.
