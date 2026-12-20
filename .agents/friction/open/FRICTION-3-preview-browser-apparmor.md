---
summary: AppArmor prevented the T3 preview browser from starting
work-item: none
branch: master
environment: linux
agent: Codex, GPT-6.3 Astra
---
## Problem
Opening the collaborative browser to verify four site previews failed because AppArmor blocked the browser sandbox. This prevented interaction checks and screenshots through T3.
## Workaround
Installed the matching Playwright Chromium headless shell in the preview environment and ran the browser checks there.

## Also seen
- none · master · linux · Codex, GPT-6.3 Astra · Skyline layout review
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · T3 HTML preview of the sky comparison
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · Night mode comparison
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · Simpler skies comparison
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · Daytime bubble comparison
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · Night sky motion recording
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · Sky Easter egg gallery
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · Daytime visitor recordings
