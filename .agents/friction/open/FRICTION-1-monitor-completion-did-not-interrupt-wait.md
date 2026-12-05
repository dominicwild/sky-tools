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
