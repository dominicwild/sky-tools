# Seasonal artwork

The daily calendar sync commissions one edition for a confirmed festival or new season. Two GPT-6.3 Astra workers use the ChatGPT subscription. The artist draws the set. A second worker reviews the result in the app, improves it and decides whether it is ready. The daily agent owns validation and publication.

Both workers stay in this checkout. No worktrees, branches, staging, commits, pushes or further agents. Keep screenshots, browser data and other temporary files outside the repository. Use Linux here for all browser work. Limit test and build concurrency to four workers. Leave credentials, job settings and unrelated files alone.

## Artist

Read the named calendar entry in `data/skyEvents.ts` and check the official announcement. Pick four distinct subjects from this edition's new activities, scenery or items. Look at earlier editions and the everyday visitors to avoid repeating them. Draw original shapes. Do not trace game assets or copy characters.

Use `data/seasonal-skies/days-of-feast-2026` as a reference for the file structure. Work in `data/seasonal-skies/<calendar-id>/`. Complete any unfinished work for this edition there. Register the pair of imports and its exact `eventId` in `data/seasonal-skies/index.ts`. Keep all earlier editions. Give every drawing a unique, descriptive preview name.

* In `night.ts`, make two independent constellation families. Each has one drawing, with sparse points, clear paths and bright stars on the important joins. Try each at 70 and 180 pixels.
* In `day.ts`, make two moving silhouettes. Use the existing shadow renderer and negative space. Time runs from −8 to +8 seconds. Pass through the bright part of the bubble near zero, where the figure should be recognisable even at 0.65 scale. Make the motion suit the subject.

Run the focused sky tests and typecheck. Give the four preview names and explain how the subjects relate to this edition.

## Reviewer

Independently judge all four subjects against the announcement. Inspect the diff for unrelated changes and repeated motifs. Fix unclear silhouettes, stray star paths, awkward movement and clipping in this edition. Recheck every correction.

Use a temporary Next development server on a spare port with `npm run dev -- --hostname <LAN-address> --port <port>`. Stop your server and close your own browser session when done. Use a dedicated agent-browser session. Open `/about?day=<name>` in light mode or `/about?constellation=<name>` in dark mode. Use the theme button to switch. These preview keys only work in development.

Watch each drawing at 390 × 844 and 1360 × 880. Inspect several moments of each flight, especially around the midpoint. Check that the night drawings read against the moving stars. Look at the actual screenshots. Save the final visible poses as `day-1-phone.png`, `day-2-phone.png`, `night-1-phone.png` and `night-2-phone.png`, then the same four with `desktop` in place of `phone`, in the supplied review folder. Use the order in the files. Leave all eight images there for the daily run.

Report the visual findings and any repairs. Withhold approval if the visuals, checks or screenshots are incomplete.
