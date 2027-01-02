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
