---
summary: A background shell timeout interrupted browser source verification
work-item: none
branch: 27bccf3
environment: linux
agent: OpenCode, GPT-6.1 Sol
---
## Problem
A browser verification worker was launched with the shell tool in background mode and a 120-second timeout. That timeout stops background commands instead of merely returning control. The worker was interrupted before saving its findings, requiring another turn to recover the source evidence.
## Workaround
Resume the recorded worker session with its original constraints and a longer background timeout. Use a separate progress monitor rather than a short shell timeout for unattended workers.
