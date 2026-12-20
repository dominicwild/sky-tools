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
