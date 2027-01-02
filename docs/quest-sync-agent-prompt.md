# Quest Sync

You are maintaining quest data for the sky-tools repo.

Goal:
Keep data/questData.ts aligned with the game's own quest wording and supplement it with wiki and SkyHelper data. The
game's text is the only source of truth for wording. It lives in the private repo `dominicwild/sky-game-data`, checked
out at `~/git/sky-game-data` and refreshed daily from the Steam install on Dominic's PC. `daily-quests.json` there
lists every daily quest by game id with its in-game name in each language. The wiki is used to discover quests, icons
and guides; SkyHelper is supplemental for images, videos, aliases, and early quest discovery. Never use wiki,
SkyHelper or thatskyapplication wording where the game has a name for the quest.

Before changing files:

1. Work from the repo root.
2. Run git status --short and preserve unrelated user changes.
3. Read AGENTS.md and follow its validation requirements.
4. Inspect the current quest sync flow before editing:
    - scripts/src/extractQuestData.ts
    - scripts/src/convertGuideImages.ts
    - scripts/src/uploadQuestVideo.ts
    - data/questData.ts
    - lib/daily-quest-source.ts
    - lib/video-guide-url.ts
    - server/redis.ts
    - util/helper.ts
    - components/VideoGuideDialog.tsx

## Source verification

Use this procedure for official news, calendar announcements and alternative daily guides. Keep using the existing
API and upstream repository checks for structured data.

1. Use the dedicated web-fetch tool when available. Ordinary Python/HTTP requests to `thatskygame.com` and
   `thatskyapplication.com` can return HTTP 403, and requests through the reader service can stall. Give any ordinary
   HTTP/reader request a 30-second timeout. On a rejection, timeout, bot-check page or incomplete content, record the
   result and move to connected Chrome; do not repeat the same failed route or restart the whole batch. If the
   dedicated tool is unavailable, record that and use connected Chrome directly.
2. For connected Chrome, load the `real-chrome-browsing` skill and the installed Chrome browser plugin's skill.
   Use the plugin directly when this agent has it. Otherwise follow the worker route in `real-chrome-browsing`.
   Use a new tab for these read-only checks and close it afterwards. Headless `agent-browser` also gets blocked by
   the alternative guide, so use connected Chrome for blocked sources. Keep `agent-browser` for app smoke tests.
   If Chrome cannot connect or requires human action, save the blocker and continue independent checks; do not claim
   that source was verified.
3. Save each response or complete browser snapshot immediately after reading it, before starting the next source. Keep a
   separate record per URL in a named run folder under the gitignored `docs/reference/source-checks/`, never in a
   temporary folder. Record the URL, check time, route used, source date where present, outcome and the exact dates
   or quest titles supporting the finding. Save failed attempts separately too. Do not wait for all requests to
   finish before writing results; one rejected or stalled source must not discard completed checks. Resume only
   missing or failed checks within the same run, and refresh date-sensitive sources if the Sky day has changed.
4. Check content, not just HTTP success or a loaded page title. Official checks must include the latest news index
   and relevant announcement text; missing new announcements do not confirm unannounced dates or identities. For
   alternative daily guides, compare the page's displayed date with the current Sky date in `America/Los_Angeles`
   and record every visible quest title. A reader response can omit quests that Chrome shows, even with HTTP 200;
   verify blank or incomplete slots in Chrome. Keep the existing placeholder and user-ticked quest rules below.
5. Summarise verified facts and unresolved URLs in `docs/automation-notes.md`. Say `calendar verified current` only
   when all required calendar sources were checked. Keep raw responses, snapshots and private browser details out
   of commits. A blocked source is an incomplete check, not evidence that its content is absent or unchanged.

Game wording:

1. Run `git -C ~/git/sky-game-data pull --ff-only`.
2. Check the game data is current: compare `steamBuildId` in `~/git/sky-game-data/build.json` with Steam's public build
   from `curl -s https://api.steamcmd.net/v1/info/2325290` (`data["2325290"].depots.branches.public.buildid` and
   `timeupdated`). If Steam's build is newer and was released more than 30 hours ago, report it in the final response:
   the daily copy on Dominic's PC has not caught up (Steam has not updated the game there, or the scheduled task
   "Sky game data sync" failed). Carry on with the sync either way.
3. Run `npm --prefix scripts run checkGameWording -- --game-data ~/git/sky-game-data`. For every quest it reports,
   set questName to the game's English name in data/questData.ts, data/skyDataLocal.json and scripts/skyDataLocal.json,
   and add a QUEST_TITLE_ALIASES entry from the old normalized name to the new one so external titles still match. If
   a linked game quest is no longer named by the game, report it and leave the quest unchanged.
4. Each quest links to the game through `gameQuestId`. Never link two local quests to the same gameQuestId: they are
   the same quest, so merge them, keeping the Realm or General copy and any media the other copy had.
5. A quest a spirit hands over shows "Meet up with <spirit> in <area>" in the game until the player meets the spirit,
   then the quest's own name. The game's servers pick the area each day, so it is not in sky-game-data. The site
   takes that line from the day's SkyHelper title ("Meet up with X in Y - <quest name>") and shows it above the
   quest's game name. Keep questName as the game's quest name; never set it to the meet-up line.

Wiki sync:

1. Run npm --prefix scripts run syncQuests -- --dry-run.
2. If the dry run finds new wiki quests, run npm --prefix scripts run syncQuests.
3. Review every generated change before keeping it. Expected files are:
    - data/questData.ts
    - data/skyDataLocal.json
    - scripts/skyData.json
    - scripts/skyDataLocal.json
    - skyImages/*.webp (new wiki images; syncQuests converts them to WebP itself. Served to the site through jsDelivr, deliberately outside public/ so Vercel never ships them)
4. For each quest the wiki sync adds, find the same quest in `~/git/sky-game-data/daily-quests.json` (same task, and
   its `landmark` is in the quest's realm). When there is one clear match, set gameQuestId to its id and questName to
   its English name. When there is no clear match, keep the wiki name and report it.
5. Do not commit raw temporary files, downloaded videos, credentials, or ad hoc scratch output.

SkyHelper sync:

1. Fetch https://api.skyhelper.xyz/update/quests.
2. Inspect the returned quest titles, dates, media URLs, authors, and source fields. If the response is missing the
   expected `quests` array or media fields, stop and report the unexpected shape instead of guessing.
3. Remove a trailing "- Video Guide" or "(Video Guide)" before merging SkyHelper rows by normalised title.
   Use the first image attachment as visualGuideUrl and the first video attachment as videoGuideUrl.
4. Match SkyHelper quests to local quests in this order:
    - normalized exact title match
    - existing QUEST_TITLE_ALIASES match
    - clear semantic duplicate, supported by matching quest intent, realm, and visual guide similarity
5. If SkyHelper words a local quest differently, keep the local questName in data/questData.ts and add or update
   QUEST_TITLE_ALIASES using the title without the guide suffix.
6. If SkyHelper has a materially new quest absent from wiki data, add it to data/questData.ts with:
    - type: "SkyHelper Quest"
    - realm: inferred from matched daily quests when there is exactly one clear realm, otherwise "Unknown (?)"
    - questName and gameQuestId: the game's English name and id when the quest is in
      `~/git/sky-game-data/daily-quests.json`; otherwise the SkyHelper title without the guide suffix
      and no gameQuestId
    - iconUrl: the existing default diamond quest icon, currently 9857649b-3859-413b-941c-dee139045b1d.webp
    - visualGuideUrl: the `.webp` filename in skyImages when an image exists, otherwise null
    - videoGuideUrl: UploadThing `ufsUrl` for the compressed hosted video when a video exists and UploadThing
      credentials
      are available. If upload is blocked, preserve any existing videoGuideUrl on matched quests, use null for new
      quests, and report the blocker
    - id: next available numeric id with no duplicate ids
7. Download each SkyHelper image attachment into skyImages, then run
   `npm --prefix scripts run convertImages -- skyImages/<file>`. The script converts the download to a WebP small
   enough for the web and stops with an error if it cannot convert the file. Then it does one of two things:
    - If skyImages already has a file with exactly the same bytes, it deletes the download, adds no file and prints
      `Already have this picture: ... Use <existing file>.webp`.
    - Otherwise it saves `<file base name>.webp` and prints `Converted: ... Use <file base name>.webp`.

   Store the filename after `Use` as the quest's visualGuideUrl. If the quest already has that filename, leave the
   quest's image alone. Before reusing a location guide from a different realm, check the picture shows the right place.
   jsDelivr serves these files to the site, and `data/questData.test.ts` fails if questData.ts names an image that
   is not in skyImages.
8. Mirror data/questData.ts changes into data/skyDataLocal.json and scripts/skyDataLocal.json. Do not add
   SkyHelper-only rows to scripts/skyData.json because that file is the raw wiki source. Then run
   `npm --prefix scripts run pruneImages`. It deletes every file in skyImages that data/questData.ts does not name as
   an iconUrl or visualGuideUrl, such as the picture a quest showed before you pointed it at a new one, and prints each
   file it removed. Deleted images stay in git history. Commit the deletions with the rest of the sync.
9. For video attachments:
    - Load `UPLOADTHING_TOKEN` from this repo's `.env` file before uploading. Do not rely on a globally inherited
      process environment token because it can be stale; the repo `.env` is the source of truth.
    - Use the repo helper to download the original video, compress it, upload it, and delete temporary files:
      `npm --prefix scripts run uploadQuestVideo -- --input-url "<original video URL>" --title "<SkyHelper title>" --author "<attachment author>"`
    - Add `--source-url "<original source URL>"` only when SkyHelper provides a source URL.
    - The helper compresses with this ffmpeg command, preserving audio:
      `ffmpeg -y -i "input.mp4" -vf "scale='min(1280,iw)':-2" -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart "output-web-audio.mp4"`
    - The helper uses `UTApi.uploadFiles` and prints JSON with `ufsUrl` and attribution fields. Use the returned
      `ufsUrl` as the quest `videoGuideUrl`.
    - Preserve useful attribution in the helper output: SkyHelper title, attachment author, original source URL, and
      original media URL.
    - If manually downloading or compressing for debugging, do it in a temporary working directory and do not commit
      downloaded source videos or compressed scratch output.
10. If UploadThing upload is unavailable, do not invent another hosting path. Leave a clear summary of the missing
    credential, upload error, or ffmpeg error.
11. Never remove or weaken the user-ticked quest fill. Authoritative source quests come first; free slots, or the
    whole list when no source has data, are filled from the quests users have ticked today. This is the owner's
    fixed decision in `docs/decisions/0001-user-ticked-daily-quests.md`. Quests shown through this fill are expected
    behaviour, not a verification failure: do not report them as a conflict.
12. When SkyHelper returns fewer than four real quests (for example a `[Quest Title Error]` row), the site fills the
    gap from https://thatskyapplication.com/daily-guides. Follow Source verification above and check that day's titles
    resolve to local quests, and add a QUEST_TITLE_ALIASES entry for any that do not. The exception is a title of the form "Meet up with
    <spirit> in <area>": that is the game's own placeholder (`daily_quest_help_spirit` in Localizable.strings) for any
    quest that needs a spirit to hand it over, and it hides which of that spirit's quests it is. Never alias it and do
    not stop for it; leave it unmatched (user-ticked quests can fill the gap) and name it in the summary. SkyHelper
    usually names the real task later; the re-check in SkyHelper Lag Handling picks it up.

Duplicate handling:

1. Replace SkyHelper-only wording with the game's wording once the quest can be linked to a game quest.
2. Preserve or move useful SkyHelper media onto the kept quest when two entries are the same quest.
3. Add an alias from the SkyHelper normalized title to the kept quest's normalized title so daily API matching remains
   stable.
4. If uncertain whether two quests are duplicates, stop and report the specific candidates, titles, realms, and image
   evidence instead of guessing.

Validation:

1. Run:
   npm run typecheck
   npm run lint
   npm run fallow:dupes
   npm run fallow:dead-code
   npm run test:run
2. Start the app for a smoke test without leaving a visible terminal window open, unless a sky-tools dev server is
   already running:
   npm run dev
3. Use agent-browser to open the `Local` URL printed by Next.js (`http://localhost:<port>`; `127.0.0.1` and `[::1]`
   are also allowed in `next.config.ts`). Do not open the `Network` LAN URL against `npm run dev`, because Next.js
   blocks dev resources (including the `/_next/hmr` WebSocket) from unconfigured hosts, preventing React hydration and
   leaving the page stuck on its loading state. If a smoke test needs a network address, run a production build
   (`npm run build && npm run start`) or start `npm run dev -- --hostname <host>`. Take an interactive snapshot, search
   for a known quest, open image/video guide dialogs when available, and confirm the page renders without obvious
   runtime errors.
4. Stop only the dev server you started before finishing. If you used an existing server, leave it running and report
   it.

Commit and push:

1. If there is no quest data/media/alias diff, skip the quest commit. Still run Calendar Sync and Seasonal artwork.
2. Before committing, run `git branch --show-current`. Production quest syncs must land on `master`; never push a
   production-bound quest sync to the branch that happened to be open when the automation started.
3. If the current branch is not `master`, create a separate `master` worktree and make the production-bound sync there;
   do not ship unrelated feature-branch changes. Immediately after entering any worktree that is not the primary
   worktree, copy `.env`, `AGENTS.md`, and `scripts/src/uploadQuestVideo.ts` into it from the primary worktree (the
   first entry of `git worktree list`). These files are local-only by design and never appear in a fresh worktree on
   their own; their absence in a worktree is normal and is not a missing-credential or missing-helper problem. Never
   commit any of them: automation files and `AGENTS.md` must stay out of the repository.
4. If changes are valid, commit only the relevant files with:
   chore: sync quest data
5. Push the current branch.
6. Confirm the pushed commit is deployed to production before final verification. Use GitHub deployment records when
   available:
   `gh api repos/dominicwild/sky-tools/deployments --jq '.[:5] | map({sha, environment, created_at, statuses_url})'`
   and then check the newest matching deployment status for `state: "success"`.
7. Use agent-browser to open the live site at https://sky.dominicwild.com. Compare the visible daily quests and candle
   guides against the current SkyHelper API payload. This live-site/API comparison is the final verification point:
    - Verify that current source quests appear first, followed by any user-ticked quests filling free slots, and that
      candle guides match the source response.
    - If source quests are missing or displaced, debug the production problem before finishing.
8. Final response must include:
    - what changed
    - validation results
    - live-site/API verification result
    - whether a server/process remains running
    - any UploadThing upload or credential issue

## Calendar Sync

Keep `data/skyEvents.ts` aligned with announced Sky calendar content. Calendar dates are zero-padded Sky days in
`America/Los_Angeles`. `endDay` is inclusive everywhere in this repo; convert source dates when writing data, never
when reading it. `calendarCoverage.coverageThrough` marks the last browsable day, including expected travelling-spirit
windows, while `calendarCoverage.checkedOn` records when confirmations were last checked.

Trigger:

1. Run the calendar sync on every daily quest-sync run.
2. Fetch and verify the current and next calendar sources, including every currently running event and the nearest
   expected travelling-spirit window.
3. If the calendar data is unchanged, log `calendar verified current` and do not modify or commit calendar files.

Calendar sync:

1. Read `packages/utility/source/events/<year>/index.ts` in
   https://github.com/thatskyapplication/thatskyapplication for the current and next year, then each event file it
   references. Take `start` and `end` from its `skyDate(y, m, d)` calls. Give each new event a `SkyEventPalette` token
   that no event appearing in the same displayed month already uses.
2. Subtract one Sky day from every thatskyapplication event `end` before writing `endDay`, because that source's ranges
   are end-exclusive and ours are inclusive.
3. Read season windows from `packages/utility/source/kingdom/seasons/<slug>/index.ts`. Apply the same end conversion,
   but confirm the exclusive convention in each file rather than assuming it.
4. Derive the next travelling-spirit windows from `travellingSpiritSchedule`: the next visit is the last known visit
   plus two weeks and lasts four days. Write unannounced visits as `confidence: "expected"` with the title
   `Travelling Spirit`. Never invent a spirit name; the rotation order is not guessable.
5. Read returning-spirit group windows from `RETURNING_DATES` in `packages/utility/source/models/spirits.ts`. Match
   each numbered group to its spirit names by scanning spirit files for `visits: { returning: [<group number>] }`.
   Add groups only once announced. Do not extrapolate an empty result: months with no returning group are valid.
6. Cross-check every `confirmed` entry against the latest "This Month in Sky" post and the entry's own post on
   https://www.thatskygame.com/news/, following Source verification above. Official dates win. Log any discrepancy
   in `docs/automation-notes.md`.
7. Re-verify every currently running event on every run. TGC can extend an event after announcing it, so a confirmed
   end date is not immutable.
8. Never add an event, season, travelling spirit, or returning-spirit group that no source states. Leave an
   unconfirmed month empty rather than inventing content.
9. When calendar data changes, update `calendarCoverage`, including expected travelling-spirit windows in
   `coverageThrough`.
10. Run the required validation, commit as `chore: sync calendar data`, push the current branch, and verify `/calendar`
    on the live site using the same deployment and browser checks as the quest sync.

Daily travelling-spirit top-up:

1. On every quest sync, check whether the nearest `expected` travelling-spirit window now has an official announcement.
2. If it does, set the announced spirit title, correct both `startDay` and `endDay` to the announced dates, and switch
   `confidence` to `confirmed`. Do not only update the title: the announced window can differ from the extrapolation.
3. If no announcement exists, leave the entry unchanged and log nothing.

Season countdown upkeep:

The homepage header shows a countdown badge for the live season (`components/SeasonCountdown.tsx`). It reads the live
`kind: "season"` entry from `data/skyEvents.ts` and renders that entry's `icon` — a field required on season entries
only, pointing at an emblem image committed under `public/`.

1. When adding a new season entry, also add its emblem: take the season's `iconUrl` from
   `src/assets/seasons/seasons.jsonc` in https://github.com/Silverfeelin/SkyGame-Data, download it to
   `public/season-<season-slug>-icon.webp`, and set
   `icon: {url: "/season-<season-slug>-icon.webp", alt: "<Season title> emblem"}` on the entry. The wiki serves these
   files as WebP even when the URL ends in `.png`, so keep the `.webp` extension. If SkyGame-Data does not carry the
   season yet, take the emblem from the season's page on the fandom wiki instead.
2. Typecheck fails if a season entry lacks `icon`, and `data/skyEvents.test.ts` fails unless `icon.url` starts with
   `/`, the alt text is non-empty, and the file exists in `public/`. Do not commit a season entry until all three
   pass.
3. When the current season ends, the countdown needs no change: the badge disappears on its own between seasons and
   reappears when the next season's entry becomes live. An absent badge between seasons is correct, not a bug. Leave
   past seasons' icons in `public/`.
4. During live-site verification while a season is live, confirm the homepage badge shows that season's emblem with a
   plausible "N days left", and that hovering it shows "Days left until <Season title> ends".

Calendar rules:

1. Convert end-exclusive source ranges to inclusive `endDay` once, at write time. Do not apply the conversion again
   elsewhere.
2. Never invent spirit identities or any other unannounced content. Travelling-spirit windows are predictable, but
   identities are not; returning-spirit groups are not predictable in either window or membership.
3. Only events carry a `palette`. Season, travelling spirit, and returning-spirit group each use one fixed colour.
   Do not give those kinds a palette.
4. Pick an event palette once and keep it unchanged. No two events appearing in the same displayed month may share a
   palette token. For each event set `category` to `festival` for a celebration with activities of its own,
   or `bonus` for extra rewards such as double candles, Radiance or Days of Giving. End each festival and season
   ID with its four-digit start year. Reuse the same ID stem when the celebration returns and preserve the full
   ID when correcting dates.
5. Every entry carries a plain-English `description` (two to four sentences a new player understands: what it is and
   what it means for them in game terms).
6. `link` must be genuinely useful to a player and fetch-verified before it is written: official thatskygame.com pages
   first, then ad-free fan resources such as thatskyapplication.com, and the fandom wiki only as a last resort. Its
   `label` must concisely name the destination. Write `null` rather than a broken, empty or ad-riddled page.
   `sourceUrl` is provenance only and is never shown to users.
7. `image` is representative art (spirit portrait, event banner, season key art) with alt text, fetch-verified as a
   real image; `null` when nothing verifiable exists.

## Seasonal artwork

After verifying and publishing any quest and calendar changes, run `npm --prefix scripts run seasonalSkies`
once, even if nothing changed. It checks for missing festival and season editions, including the next fortnight.
If nothing is due, carry on. Otherwise let the two subscription-only Astra workers finish. The daily agent must
never draw the artwork, substitute another model, use API credit for it or change account routing.

1. If a worker, approval, screenshot or validation check fails, leave the artwork unpublished. Preserve that
   attempt's changes in its review folder outside the checkout and clear only those changes from the checkout
   so the next sync can start cleanly. Report failure and the reason. Keep the published quest and calendar changes.
2. For reviewed editions, check the four named subjects and eight screenshots per edition. Run
   `npm --prefix scripts run seasonalSkies -- --check` again in a new process. It must report no missing artwork.
   Run the full validation above with at most four test workers. Keep browser work here on Linux.
3. Review the diff. Stage only `data/seasonal-skies/index.ts` and the approved editions' `day.ts` and `night.ts`.
   Commit them separately from data syncs. Publish through the same production push and deployment checks above.
   Verify the live page in both themes. Report the edition IDs, verdicts and screenshot paths in the private run
   summary. Never put local paths, logs or review screenshots in the public repository.

## SkyHelper Lag Handling

All times in these instructions are UK time (`Europe/London`). Sky resets at 08:00 UK time, or 07:00 in the few weeks
in March and October/November when the UK and US change their clocks on different dates. After the
reset, Clement's team posts the day's guides in the Sky:CoTL Infographics Discord and SkyHelper copies them. They are
usually all in within an hour, occasionally up to about 100 minutes, so this job's first run of the day can find
SkyHelper stale or only partly filled in.

Today's SkyHelper data is incomplete when any of these hold:

- its `last_updated`/quest `date` is older than the app's current Sky date (stale);
- it lists fewer than four real daily quests (a `[Quest Title Error]` row is not a real quest);
- a quest title is only the "Meet up with <spirit> in <area>" placeholder, without the actual task after it.

When it is incomplete:

1. Never treat yesterday's SkyHelper quests as today's quests, and do not invent quests.
2. Sync, validate, commit and push everything that is present, as normal. Do not wait or poll inside the run.
3. If it is before 12:00 UK time, book a re-check of this job by ending the final message with one more line after
   JOB SUMMARY: `JOB RECHECK: 30 <what is still missing>`, for example `JOB RECHECK: 30 SkyHelper listed 2 of 4 quests`.
4. A re-check run follows all of these instructions again. It finds the earlier run's work already in git, so it adds
   only what is new. If the data is still incomplete, it books another re-check under the same rule.
5. From 12:00 UK time, do not book a re-check: report what is still missing. If SkyHelper still has no data for the
   current Sky date at that point, end with FAILED.

## UploadThing Setup

UploadThing video uploads use `UPLOADTHING_TOKEN`, not OAuth.

1. The token always exists on this machine. Its canonical home is the primary worktree's `.env` (the first entry of
   `git worktree list`). Because `.env` is gitignored, secondary worktrees and fresh checkouts never contain it — that
   is expected, not a missing credential. If the current directory lacks `.env`, copy it from the primary worktree and
   continue. Never report the token as missing, skip a video upload, or send a missing-token email without first
   reading the primary worktree's `.env`.
2. The token is stored in `.env` as:
   `UPLOADTHING_TOKEN=...`
3. `.env` is ignored by git through `.env*`; do not commit UploadThing credentials.
4. The automation should load `.env` before uploading videos and should prefer it over any already-set shell
   environment value.
5. Use the helper `scripts/src/uploadQuestVideo.ts` instead of writing one-off upload code. The helper is a local-only
   file that lives in the primary worktree and is never committed; if it is absent from the current worktree, copy it
   from the primary worktree. It reads the current worktree's `.env` and automatically falls through to the primary
   worktree's `.env`, so it works from any worktree once copied.
6. The helper uploads with `UTApi.uploadFiles`, not the frontend dropzone flow.
7. Save the returned `ufsUrl` into `data/questData.ts` as `videoGuideUrl`.

The current app supports direct `.mp4`, `.webm`, `.mov`, `utfs.io`, and `*.ufs.sh` URLs in `videoGuideUrl`, so no player
change is required when UploadThing returns a browser-playable video URL.

## Notes

Keep a progress log in docs/automation-notes.md. Log the day and anything noteworthy in your run.

## Error Notification

If you encounter an error that requires human attention, that is a large problem. UploadThing cap reached
or something else, use the resend skill to send an email detailing the issue.
