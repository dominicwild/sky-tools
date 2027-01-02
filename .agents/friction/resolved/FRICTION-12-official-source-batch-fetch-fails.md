---
summary: Batch fetching official calendar sources timed out and returned HTTP 403
work-item: none
branch: 8fa4747
environment: linux
agent: OpenCode, GPT-6.1 Sol
---
## Problem
The calendar re-check fetched the official news posts through the reader service with Python's HTTP client. One request exceeded 90 seconds, causing the batch to fail before saving its results. Fetching the posts directly then returned HTTP 403. This interrupted source verification and cost several minutes.
## Workaround
The dedicated web-fetch tool read the official posts successfully. Use Chrome for any remaining source checks that require a browser, and preserve successful responses individually rather than waiting for the entire batch.

## Also seen
- none · 4338e48 · linux · OpenCode, GPT-6.1 Sol · Python requests returned HTTP 403; dedicated fetching and Chrome used.
- none · 73870f9 · linux · Codex, GPT-6 · Direct alternative-guide fetch returned HTTP 403; connected Chrome completed verification.
- none · 637c1d6 · linux · Codex, GPT-6 · Alternative guide blocked headless Chrome; connected Chrome verified all four quests.
- none · 40f6215 · linux · Codex, GPT-6 · Alternative guide blocked headless Chrome; connected Chrome verified all four quests.
- none · fix/source-verification-friction-12 · linux · Codex, GPT-6 · Direct official and alternative requests still return HTTP 403; connected Chrome reads both.

## Resolution

Added a shared Source verification procedure to `docs/quest-sync-agent-prompt.md`, referenced by both the calendar
and alternative-guide checks. It names the dedicated web-fetch tool and connected Chrome routes, bounds ordinary
HTTP/reader attempts to 30 seconds, and requires saving each result before starting the next source. Failed and
incomplete checks remain visible and do not discard completed work. Private evidence stays outside commits.

Verified on 2 January 2027, 01:19–01:23 UTC (Sky date 1 January):

| Check | Result |
| --- | --- |
| Direct Python HTTP requests to the official December post and alternative daily guide | Both returned HTTP 403, confirming the problem still exists. |
| Connected Chrome: official news index, June–December monthly posts, anniversary post and latest Dear Van Gogh retrospective | All ten pages were readable; each successful snapshot was saved independently. The latest monthly post is December; it says January's post is due in the week of 4 January. |
| Connected Chrome: [December announcement](https://www.thatskygame.com/news/this-month-in-sky-december-2026-edition/) | Read the announcement text: Feast runs 18 December–7 January, Pearl ends 31 December, and the travelling-spirit window is 31 December–3 January. |
| Connected Chrome: [alternative daily guide](https://thatskyapplication.com/daily-guides) | The displayed date is 1 January 2027. All four titles are visible: Call to 5 different players, Use expressions with players, Wave to a player, Make a new acquaintance. |
| Failure after successful checks | A separate alternative-guide request returned HTTP 403. SHA-256 comparisons confirmed all three earlier Chrome snapshots remained unchanged; the following Chrome checks completed and were saved separately. |

The dedicated web-fetch tool was unavailable in this session, so its historical success was not retested. The
connected Chrome route was verified directly and its tab was closed afterwards. This verifies source access and
result preservation; a full quest/calendar content sync was outside this repair.
