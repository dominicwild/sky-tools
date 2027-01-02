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

## Resolution

Fixed in [dom-ai-config 332c2c8](https://github.com/dominicwild/dom-ai-config/commit/332c2c84b0946bd2e1976bc567107f435de105c5).
The shared setup installs and loads a path-specific AppArmor
allowance for T3's versioned headless-shell executable, without adding a global
exception.

On the affected Ubuntu 26.04 worker, the setup check now passes and both cached
T3 browser versions open a probe page with their sandbox enabled. Both previously
failed with exit 133 and "No usable sandbox". The profile is also installed on
three other workers, but their T3 browsers have not been downloaded, so runtime
verification remains pending there.
