# Review cycle 2 (390x844 dark, 320 dark, 390 light, lb, offline)

Method: built app, Playwright (chromium) walk as a user: import `fixtures/my-split.plan.json`, two Day 1 sessions, every tool sheet, lb + RPE, supersets, undo, deep links, backup/wipe/restore, v1 backup, 418 workouts / 6270 sets seeded (2 years), offline reload. Screens: `/tmp/claude-0/s/946500928500/scratchpad/review2/` (NN-*.png). Scripts there too (t*.js).
Worked well: plan import (twice adds nothing, "Plan already imported; schedule set"), backup round trip (every table, all 26 sets byte-identical incl. rpe/note/tags/setType, body, restDays, schedule), v1 backup restores, bad/newer files give clear messages, restore undo, remove-set undo, deep links (never replace a running workout, #/today names the routine), draft survives reload, PR row with old/new values, no console errors, no horizontal scroll at 320, no target under 44px.
Performance on 2 years: Home ready 0.4 s, Progress 70 ms, You sub-screens ~130 ms, charts fine. No problem.

## P0 broken
None.

## P1 clearly bad
1. Workout screen, "Plates" tool shown on every exercise: dumbbell press, machines, cable fly, pec deck (`10-workout-start.png`, `37-plates-lb.png`: bar calculator opened on Chest press machine). Each of 5 exercises carries History + Rest + Plates + Superset link + suggestion chip: about 5 controls above the first set, so the screen is crowded (`15-session2.png`: first set starts 340px down, with RPE on 13 sets fills 4 screens). Fix: show Plates only for barbell exercises (equipment); fold History/Rest into one "..." per exercise or a single quieter text row; show the suggestion as one line of text with a tappable value, not a bordered card with an up-chevron.
2. RPE on (Settings) adds a 6-10 chip row under every set, done or not (`36-lb-rpe.png`, `38-superset.png`): doubles row height, no visible selected state. Fix: show the row only for the set just completed (or on tap of the set), highlight the chosen chip, `aria-pressed`.
3. Offline cold start loses the fonts: `vite.config.ts` globPatterns has no woff2, so Barlow/Atkinson requests fail offline (`FAILED .../barlow-condensed-latin-600-normal-*.woff2`, 6 failures in console; `sw.js` has 0 woff entries). App still loads but with fallback fonts once the HTTP cache is dropped (iOS evicts). Fix: add `woff2` to globPatterns and drop the `.woff` fallback.

## P2 polish
4. Suggestion text is wrong with ranges: Chest press machine last time 50x12, chip says "Every set hit 10 reps last time" (rep ceiling fixed at 10, `15-session2.png`, `21-suggest-applied.png`). Fix: use the routine's repsMax when present (plan import now stores 8-12) or say "last time 3 x 12".
5. Prefill vs Previous disagree: Previous shows 40/42.5/45 but all three sets are prefilled 45 (`15-session2.png`). Prefill each set from its own previous set (or show only the last-set weight).
6. Set type / tags / note is reachable only by tapping the plain set number; nothing hints at it (`20-set-sheet.png`). Fix: tiny "..." affordance or a type letter (W, D, F) next to the number; mention in the first-run tip.
7. Home with a plan: the today card has a 2-line "Start Day 5 - Upper (chest + back)" button AND a fixed "Start workout" bar below (`06-home-plan.png`); duplicate CTA, wrapped label. Fix: hide the bar when the card has a Start button, or label the card button "Start".
8. Home banners stack (at-risk, Home Screen tip, a third hidden under the Start bar) in `29-home-v1.png`. Fix: show one banner at a time by priority.
9. 320px: tools row wraps, Plates alone on a line; header "PREVIOUS KG" touches (`50-workout-320-dark.png`). Fix: shorter column title ("PREV") or tighter tools.
10. History sheet stats have no unit (Est. 1RM 60, Heaviest 45, Best volume 1275, `17-history-sheet.png`); only a footnote says kg. Fix: append unit; lb users see lb?
11. Quests medals show dates as 12/17/2026 (US) while the rest of the app uses "Thu, Dec 17"; all medals dated the day they were first synced, not earned (`32-Quests_and_medals.png`). Fix: same date format; earned date from the log.
12. Backup file contains the whole 941-exercise library (826 KB for 2 workouts, `backup.json`), growing to MBs with history. Fix: export only custom exercises and ones referenced by sets/routines; re-seed on restore.
13. `BACKUP_VERSION` is 5 but the comment and docs say body is version 6 (`src/domain/backup.ts`); restoring a v1 file leaves `setType` undefined on sets (works via `setTypeOf` fallback; keep that fallback or backfill on restore).
14. Data screen "Back up now" card shows "Nothing to back up yet" fine, but the in-Finish summary bar with "Level 1" is full-width red at +245 XP (`13-finish.png`); check the level progress maths (145 of 183 would be about 79%).

## Not tested
Real iPhone (share sheet, Save to Files cancel, deep links in installed PWA vs Safari, wake lock, chime audio, haptics), WebKit rendering, restore while a workout is running (the UI hides Data then; only reachable via deep link), PR celebration animation timing/reduced motion beyond static frames, body log and recap Home banner (Sun-Tue) visually, heat map 30-day table, import of real Strong/Hevy CSV after restore, screen reader, axe suite (not re-run), service-worker update flow, v2-v5 backups (only v1 and v5), IndexedDB eviction.
