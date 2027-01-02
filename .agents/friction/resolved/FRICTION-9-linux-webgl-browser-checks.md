---
summary: Firefox and WebKit could not run the WebGL checks on Linux
work-item: none
branch: prototype/skies
environment: linux
agent: Codex, GPT-6.3 Astra
---
## Problem
Checking that the compressed cloud textures reached the graphics card unchanged took several extra minutes. Headless Firefox had no WebGL 2 context. Playwright's WebKit needed additional libraries and its launcher replaced the library search path, so it could not see the temporary copies.

## Workaround
Ran both browsers on a temporary Xvfb display with software rendering. Unpacked the missing libraries locally and linked them into the temporary WebKit bundle's library directory. The browsers read back all the texture values unchanged.

## Also seen
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · WebKit libraries for the daytime canvas check
- none · prototype/skies · linux · Codex, GPT-6.3 Astra · WebKit libraries for the daytime Easter eggs

## Resolution

Fixed in [dom-ai-config 332c2c8](https://github.com/dominicwild/dom-ai-config/commit/332c2c84b0946bd2e1976bc567107f435de105c5).
The shared setup installs Playwright's listed Chromium, Firefox
and WebKit system dependencies for Ubuntu 24.04 and 26.04.

On both Ubuntu versions, fresh sky-tools checkouts and fresh Playwright 1.66.1
browser downloads launched Firefox 162.0.1 and WebKit 27.2 under `xvfb-run` with
software rendering. Both loaded the About page and its sky canvas. Each passed a
representative WebGL 2 check that decompressed, uploaded and read back 4,096
texture values with zero mismatches and zero GL errors. No libraries were
hand-extracted or copied into the browser bundles, and neither LD_LIBRARY_PATH
nor LD_PRELOAD was supplied. This verifies the host dependencies and graphics
check, not a full application test suite.
