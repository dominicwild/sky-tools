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
**Cause:** The failure lies outside this repository, in the host machine's Codex CLI Browser plugin setup and the external `real-chrome-browsing` skill. After direct requests to external sources (`thatskyapplication.com/daily-guides` or `thatskygame.com/news/`) were rejected, a spawned read-only Chrome worker reported empty Browser plugin skill directories on run `13f29fd` and could not find its Browser plugin on run `76f65ab`.

**Evidence:** Searched `sky-tools` for `real-chrome-browsing`, Browser plugin configuration, and Chrome worker instructions. None live in this repository: `docs/quest-sync-agent-prompt.md` only references `agent-browser` for local and live-site smoke tests and lists `https://thatskyapplication.com/daily-guides` and `https://www.thatskygame.com/news/` as external sources to verify. Although `server/redis.ts` fetches `thatskyapplication.com/daily-guides` through `https://r.jina.ai/http://https://thatskyapplication.com/daily-guides`, `docs/automation-notes.md` records multiple days (including 29 November and 11 December 2026) where that text reader missed quests that real Chrome showed, so replacing real Chrome with the reader feed in this repo would not reliably cover those checks. The host plugin installation and `real-chrome-browsing` skill could not be inspected from within this repository's scope.

**Exact change and where:** Outside `sky-tools`, in the host agent environment and external skills repository:
1. Inspect and fix the host's Codex CLI Browser plugin installation so its skill and tool directories are populated and accessible to spawned command-line workers.
2. Update the `real-chrome-browsing` skill so its instructions match the browser plugin layout and tool names actually available to command-line workers, and fail fast if the plugin is missing or empty.

## Also seen
- none · 76f65ab · linux · OpenCode, GPT-6.1 Sol · Chrome worker still lacks the Browser plugin; reader feed supplied the required public-page content.
- none · d7009e3 · linux · OpenCode, GPT-6.1 Sol · Empty plugin skill directory persists; dated reader view exposed three quest titles and a blank fourth slot.
