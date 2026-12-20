---
summary: Playwright kept the tracker visible after switching tabs
work-item: none
branch: prototype/skies
environment: linux
agent: Codex, GPT-6.3 Astra
---
## Problem
Checking that the sky paused in a hidden tab took several extra minutes. Playwright enabled focus emulation, so bringing another tab to the front left the tracker visible and no visibility change fired.

## Workaround
Launched a temporary Chromium profile and connected with Playwright's `connectOverCDP` using `noDefaults: true`. Switching tabs in the default context then fired both visibility changes. The tracker drew no frames in the hidden tab and resumed at the same star position.
