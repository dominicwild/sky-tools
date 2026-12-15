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

## Investigation
**Cause:** The failure lies outside this repository, in the host machine's Codex CLI Browser plugin installation and the `real-chrome-browsing` skill. When a quest-sync agent spawned the read-only Chrome worker prescribed by `real-chrome-browsing` after direct HTTP requests to `thatskyapplication.com/daily-guides` or `thatskygame.com/news/` were rejected, the worker found its installed Browser plugin skill directories empty on two separate runs (`13f29fd` and `76f65ab`) and could not operate Chrome.

**Evidence:** Searched `sky-tools` for `real-chrome-browsing`, Browser plugin configuration, and Chrome worker instructions. None live in this repository: `docs/quest-sync-agent-prompt.md` only references `agent-browser` for local and live-site smoke tests and lists `https://thatskyapplication.com/daily-guides` and `https://www.thatskygame.com/news/` as external sources to verify (`server/redis.ts` already fetches `thatskyapplication.com/daily-guides` via `https://r.jina.ai/http://https://thatskyapplication.com/daily-guides`). The `real-chrome-browsing` skill and Codex CLI Browser plugin belong to the machine's external agent setup.

**Exact change and where:** Outside `sky-tools`, in the host agent environment and skills repository:
1. Repair or reinstall the Codex CLI Browser plugin on the machine so its plugin skill and tool directories are populated and readable by spawned command-line workers.
2. Update the `real-chrome-browsing` skill instructions to match the browser plugin layout and tool names actually installed for command-line workers, and add a preflight check so a run fails fast instead of spending a full worker invocation when the plugin directory is empty.

## Also seen
- none · 76f65ab · linux · OpenCode, GPT-6.1 Sol · Chrome worker still lacks the Browser plugin; reader feed supplied the required public-page content.
