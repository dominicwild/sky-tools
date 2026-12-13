---
summary: The Chrome browser worker could not find its plugin instructions
work-item: none
branch: 13f29fd
environment: linux
agent: Codex, GPT-6.2 Sol
---
## Problem
A quest-sync re-check launched the read-only Chrome worker prescribed by the real-chrome-browsing skill after the alternative daily-guide site rejected a direct request. The worker reported that the installed Browser plugin skill directories were empty and could not perform its checks, costing a worker run and requiring a different browser interface.
## Workaround
Use the available computer-use Chrome interface directly. It opened the alternative daily guide and official news successfully, allowing the checks to finish.
## Suggested fix
Keep the real-chrome-browsing skill aligned with the browser tools and plugin instructions available to command-line workers.

## Also seen
- none · 76f65ab · linux · OpenCode, GPT-6.1 Sol · Chrome worker still lacks the Browser plugin; reader feed supplied the required public-page content.
