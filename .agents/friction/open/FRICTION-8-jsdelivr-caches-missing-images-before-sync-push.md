---
summary: jsDelivr cached missing guide thumbnails before the sync push
work-item: none
branch: 24deb26
environment: linux
agent: OpenCode, GPT-6.1 Sol
---
## Problem
The pre-push quest-sync smoke test requested newly generated guide thumbnails before they existed on the remote master branch. jsDelivr retained HTTP 404 responses for two thumbnails after the files were pushed and production deployed, so the live page showed replacement images. This delayed final verification.
## Workaround
After confirming the files were pushed, requested each affected path through jsDelivr's public purge endpoint. Both CDN providers confirmed the purge. Reloading production then loaded the new thumbnails.
## Suggested fix
Keep pre-push smoke-test image checks to existing assets. Verify newly generated guide images and thumbnails after the sync push, so the CDN is not asked for files before they exist remotely.

## Also seen
- none · 542064d · linux · Codex, GPT-6 · +1; pre-push smoke test requested new thumbnails
