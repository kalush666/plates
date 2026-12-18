# Ideas (ranked by value to one person training in a gym)

Every item is `STATUS: PROPOSED` until the owner changes it. Not built until `APPROVED`. Do not re-propose REJECTED items. Out of scope: Home design, compact scale, dark theme.

Existing already (do not duplicate): typed kg/reps, Previous column, rest timer, PR detection, Build my plan, CSV import/export, exercise thumbnails, Memories grid. `WorkoutSet.rpe` exists in the data and logger but has no UI.

## 1. Exercise history screen
STATUS: DONE (commit 56fba7b)
- Why: Tap an exercise (in the workout, picker or Progress) to see every past session, best sets, PRs and the e1RM chart in one place. Hevy and Strong both have this; it is the screen you open mid-workout to decide today's weight.
- Changes: domain: reuse `progress.ts` plus a per-exercise `bestSets`/`sessions` selector. db: read-only query by exerciseId. ui: new `ExerciseHistory` sheet, entry from the exercise card name and from Progress.
- Effort: M. Risks: none for offline; keep chart lazy-loaded.

## 2. Plate calculator
STATUS: DONE (commit 76e16e0)
- Why: At the bar you need "what plates per side for 82.5 kg". Hevy and Strong include it; saves mental maths.
- Changes: domain: pure `platesPerSide(target, bar, available)` (greedy, handles kg/lb). settings: bar weight (20 kg default) and plate inventory. ui: small sheet from the weight field (long-press or a plate icon) drawing plates in plate colours.
- Effort: S. Risks: gyms differ (15 kg bars, 1.25 plates), so settings must be editable.

## 3. RPE (or reps in reserve) per set
STATUS: DONE (commit 818550f)
- Why: Autoregulation is common in strength training; the field already exists, only the UI is missing. Lets progress charts and suggestions use effort.
- Changes: domain: none (rpe already in `updateSet`); csv import already may carry RPE. ui: optional RPE chip row (6 to 10) revealed from the set's long-press or a settings toggle so the compact row stays clean. Export in Strong CSV.
- Effort: S. Risks: extra tap in the logging flow; keep it opt-in.

## 4. Personal-record celebration moment
STATUS: DONE (commit e76d994)
- Why: Playful feel is a stated goal and PR detection already exists. A short flat "PR" burst on the set row and a summary of old vs new record at Finish makes PRs feel earned.
- Changes: ui only plus a small domain helper that returns the previous record value for the set (`pr.ts` already knows it). Honour reduced motion; haptics are not available in iOS PWA, so use a quick visual pulse and optional beep via existing `beep.ts`. Note: design rule says the only non-tap animation is level-up plate; a PR flash is triggered by a tap (Done), so it fits.
- Effort: S. Risks: no `navigator.vibrate` on iOS Safari.

## 5. Supersets and circuits
STATUS: DONE (commit a702b6c, link bar polish in the following commit)
- Why: Many lifters pair exercises; today every exercise is a separate card and rest timers run after each set.
- Changes: domain: optional `groupId` on routine exercises and `WorkoutSet`/draft exercises; logger fn `linkExercises`. Dexie schema bump (v3) plus backup version bump, optional field so old backups restore. ui: link button in the exercise card menu, linked cards shown with a shared accent bar; rest timer starts only after the last exercise of the group.
- Effort: L. Risks: schema migration, CSV export has no superset concept (ignore on export), many touch points in WorkoutScreen.

## 6. Per-exercise rest timer
STATUS: DONE (commit 86712d7)
- Why: Squats need 3 min, curls 60 s. A single global default (`restDefaultSec`) is a blunt tool.
- Changes: domain/db: optional `restSec` per exercise (stored on exercise row or per routine entry), resolved before `settings.restDefaultSec`. ui: field in the exercise card menu and the routine editor. Keep storing an end timestamp.
- Effort: S. Risks: iOS suspends timers in background; already solved by end timestamp, but sound only plays while the app is open.

## 7. Per-set notes, set types and quick tags
STATUS: DONE (commit 7054450)
- Why: Mark drop sets, failure sets or "left shoulder pinched". Strong and Hevy support set types (warm-up, drop, failure) and exercise notes.
- Changes: domain: `setType: 'normal'|'warmup'|'drop'|'failure'` (replace boolean via migration, keep `isWarmup` derived for XP rules) and exercise-level note on the draft. db: schema bump. ui: tap the set number to cycle/choose type; note icon on the exercise card.
- Effort: M. Risks: XP rules in `xp.ts` treat warm-up as 0; drop/failure must stay full XP. Migration needs tests.

## 8. Weekly summary and recap
STATUS: DONE (commit c5dbb6c)
- Why: Reinforces the streak mechanics the owner cares about: workouts vs goal, rest days used, total volume, PRs, XP gained, best lift. Shown on Sunday (new week) as a dismissible card on Home banner area or under You.
- Changes: domain: pure `weekSummary(log, restDays, weekStart)` using existing Sunday-Saturday helpers. ui: card plus a shareable-as-image option later. No notifications.
- Effort: M. Risks: iOS PWA cannot send reliable local reminders offline, so it must be pull-based (shown when opened).

## 9. Volume per muscle heatmap and weekly sets per muscle
STATUS: DONE (commit 9819cbf)
- Why: Answers "did I neglect legs?" Reuses `BodyFigure.tsx` and `muscles.ts`; show sets per muscle over the last 7 or 30 days with intensity colouring and a table behind a tap (accessibility).
- Changes: domain: `setsPerMuscle(sets, exercises, range)`. ui: new card on Progress. No db change.
- Effort: M. Risks: muscle mapping quality of the imported library (fed-* exercises) varies; fall back gracefully.

## 10. Rest-day and streak mechanics upgrades
STATUS: DONE (commit 1f7983c)
- Why: Day streak and rest days are the owner's headline mechanic, but today there is no feedback beyond a flame count. Ideas that keep "no freezes, honour system": a "streak at risk" line on Home after 6 pm local if today has neither workout nor rest day; a personal best-streak badge; a streak calendar heat view under You; undo-able "Rest day" shortcut from the workout finish summary.
- Changes: domain: `streak.ts` already derives current and best; add `atRisk(now, ...)`. ui: Home line (inside existing banner slot, no new Home layout), You streak calendar.
- Effort: S to M. Risks: no push notifications in an installable iOS PWA when closed (Web Push needs a server, which the project forbids), so reminders are in-app only.

## 11. Body weight and measurements log (optional photos)
STATUS: PARTIAL (weight and measurements shipped, commit d25ec69; photos not built: Blobs cannot go into the JSON backup and would silently be lost on restore, iOS may evict IndexedDB)
- Why: JEFIT and Fitbod track body weight, and `settings.bodyweightKg` already feeds assisted lifts and bodyweight-ratio achievements; a log makes that value live and shows a trend chart.
- Changes: domain: `BodyEntry {date, weightKg, waist?, chest?, ...}` and a trend selector. db: new table (Dexie v3), included in backup (optional field). ui: Progress or You sub-screen, chart via existing `Chart.tsx`. Photos: stored as Blobs in IndexedDB, only if the owner wants them.
- Effort: M (L with photos). Risks: photos grow storage and backup JSON size (need separate zip or skip photos in JSON); iOS may evict IndexedDB if `persist()` is denied.

## 12. Smart suggestions: next weight and deload hint
STATUS: DONE (commit a6fbc2b)
- Why: Strong/Hevy pre-fill last numbers; Fitbod suggests progressions. A simple, deterministic double-progression rule (hit top of rep range on all sets, so +2.5 kg) shown as a muted "Try 82.5" hint in the Previous column area keeps it explainable and offline. Complements Build my plan.
- Changes: domain: `suggestNext(lastSets, targetReps, increment)` pure and tested; a deload hint after 3 stalled sessions. ui: hint text, tap to apply. No db change.
- Effort: M. Risks: must never overwrite the typed value silently; routine targets (`targetReps`) are a single number, not a range, so a range field may be needed.

## 13. Backup that is easier to trust: auto export and iCloud-friendly file
STATUS: DONE (commit 62e59f9)
- Why: Offline-only data on iOS can be evicted or lost with the device. Current backup is manual share sheet plus a 7-day nudge.
- Changes: domain: add an optional Apple-Health-style CSV/JSON export of workouts (date, duration, volume) alongside the existing Strong CSV and backup JSON; ui: "Backup after every finished workout?" toggle that opens the share sheet from the Finish summary with one tap; show last backup age prominently. File System Access API is not available on iOS Safari, so it stays share-sheet based.
- Effort: S. Risks: cannot write silently to Files on iOS; every backup needs a tap. Apple Health cannot be written from a PWA.

## 14. Home Screen widgets and Shortcuts alternative
STATUS: DONE (commit fd535ab)
- Why: A lock-screen "streak" or "today's workout" widget would suit the streak focus, but PWAs cannot ship iOS widgets. Documented here so the loop does not retry it; an in-app alternative is a pinned "Today" deep link (`/#start`) users can add via the iOS Shortcuts app to open the app straight into the workout.
- Changes: ui: hash route handling for `#start` and `#rest-day`; no domain change.
- Effort: S. Risks: native widgets are impossible without an iOS wrapper app (out of scope: no backend, no store).

## 15. Quests and medals (owner declined earlier)
STATUS: DONE (commit b006d16)
- Why: Mentioned only for completeness. Not recommended. The existing ~20 achievements plus the day streak already cover the gamification the owner wants; revisit only if the owner asks.
- Effort: L.

# Cycle 2 (new proposals, ranked by value to one person training a 7-day split, 45-minute sessions)

All `STATUS: PROPOSED`. Not built until the owner marks `APPROVED`. None repeats items 1 to 15. Shared constraints: offline, no backend, installable iOS PWA, owner rules (dark theme, compact scale, Home design frozen).

## 16. Reorder, swap and notes for exercises inside a running workout
STATUS: DONE (commit e585533)
- Why: Gym equipment is often taken; the owner needs to move an exercise down or swap it for an alternative with the same muscle without losing sets already logged. Hevy, Strong and Fitbod all offer reorder and swap. Exercise-level notes ("seat 4, grip narrow") were skipped in batch B and are the most missed leftover.
- Changes: domain: `moveExercise(draft, id, dir)` and `swapExercise(draft, id, newExerciseId)` in `logger.ts` (keep group ids valid: moving out of a superset unlinks it; swap only allowed while no set of that exercise is done, or keeps done sets under the old exercise), pure `alternativesFor(exercise, library)` ranked by primary muscle then equipment. Optional `note` on the draft exercise and on `Exercise` (sticky "machine setting" note shown next time). db: Dexie v7 only if the sticky note is stored on `Exercise`; draft change needs none (optional fields). ui: up/down buttons in the exercise card menu (no drag, drag is unreliable with scroll on iOS), "Swap" opens the picker prefiltered by muscle, note icon in `.ex-tools`.
- Effort: M. Risks: `groupId` handling and rest-after-round logic must be re-tested; history and PR attribution after a swap must stay per exercise id; keep XP derivation unchanged.

## 17. Hebrew UI and right-to-left support
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: The owner is Hebrew-speaking; a portfolio-grade app that is truly bilingual is a strong statement, and a native-language UI lowers friction every day. Exercise names stay English (library is English) with optional Hebrew display names for the 80 hand-written exercises.
- Changes: domain: none; a typed string table `ui/i18n/{en,he}.ts` with `t(key, params)` and plural helpers (Hebrew has dual forms; keep to simple singular/plural plus numbers). db: `settings.language` ('auto'|'en'|'he'), optional field, no migration. ui: replace string literals screen by screen (large mechanical diff), `dir="rtl"` on the root, convert physical CSS (`margin-left`, `left`, `text-align`) to logical properties (`margin-inline-start`, `inset-inline`), mirror directional Glyphs (chevron, back), keep numbers, weights and the barbell level bar LTR (`dir="ltr"` islands, `unicode-bidi: isolate`). Add a Hebrew-capable font fallback (Atkinson Hyperlegible has no Hebrew; use a system stack or self-host Heebo/Assistant subset, offline). E2E: run a11y spec in `he` too.
- Effort: L (split: infrastructure and logical-CSS pass first, then screens). Risks: bundle size from the font (subset it); the weekday strip, charts (uPlot axes) and the week start (Sunday, already right for Israel) need bidi checks; aria-labels that E2E depends on must be keyed by id, not text; needs a native review of translations.

## 18. Rep ranges and progression targets on routines (and the Previous column)
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: `repsMin` already exists on routine entries (plan import) but is only partly shown; the owner's plan is written as ranges (3x6-10). Showing "6-10" and a clear "top of range hit on all sets: add weight" cue makes the existing suggestion chip (idea 12, fixed ceiling 10) match the real plan.
- Changes: domain: `suggestNext` takes the per-exercise `repsMin..targetReps` range instead of the constant 10; `repsRangeLabel`. db: none (optional fields exist); routine editor gets a min and max reps stepper. ui: routine card and workout set header show "6-10" and a muted target on empty set rows; suggestion chip text states the reason ("3 x 10 last time, try 82.5").
- Effort: S to M. Risks: older routines without `repsMin` must fall back to the single target; keep chip tap-only.

## 19. Estimated session length and a session timer for the 45-minute target
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: The owner keeps 45-minute sessions. Showing "about 48 min" on each routine and a quiet progress cue during the workout ("32 min, 6 sets left") helps trim the plan before starting. Strong and Hevy show duration only after the fact.
- Changes: domain: `estimateDuration(routine, history, restDefaults)` (median time per set from past workouts' set timestamps, plus the per-exercise rest, fallback 40 s work per set); `sessionInsights(log)` for time per exercise and rest actually taken. db: none (timestamps exist on sets). ui: duration chip on routine cards and Home hero card text (no layout change on Home), optional "target minutes" setting that tints the clock when over, a small Finish-summary row "longest rest, avg rest".
- Effort: M. Risks: older imported workouts have no per-set timestamps; the estimate must degrade gracefully and say "estimate".

## 20. Light, dark or automatic theme
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: Both themes already exist and pass the contrast audit, but the choice is not exposed. A setting avoids bright screens at night and matches iOS appearance. Owner rule keeps dark as default; this only adds control, not a redesign.
- Changes: domain: none. db: `settings.theme` ('dark' default | 'light' | 'auto'). ui: a Select in Settings, applied as `data-theme` on `<html>` before first paint (inline script in `index.html` reading a small localStorage mirror to avoid a flash), update `theme-color` meta on change.
- Effort: S. Risks: IndexedDB is async, so a localStorage mirror is needed to avoid a flash; iOS standalone does not re-fire `prefers-color-scheme` reliably, so 'auto' should listen to `matchMedia` change events and also re-check on `visibilitychange`.

## 21. Mesocycle planner with scheduled deload weeks
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: The owner's plan states "deload every 6-8 weeks by halving sets"; today that lives only in a text note. A lightweight block (e.g. 6 weeks plus 1 deload) shown as "Week 4 of 7" gives long-term structure and a reason to keep the streak. Fitbod and Juggernaut-style apps do this.
- Changes: domain: `mesocycle {startWeek, length, deloadEvery}` and pure `blockWeek(date)`; `deloadSets(routine)` halves working sets when starting a routine in a deload week (never changes the stored routine); suggestions pause during deload (reuse the stalled-session logic). db: Dexie v7, new optional `settings.block`, backup v7 (optional so old files restore). ui: Settings > Training block, a one-line "Week 4 of 7" under You and in the weekly recap, "Deload week" chip on routine start. Home layout untouched.
- Effort: M. Risks: must not alter streak or XP rules; the deload week should be skippable without penalty (honour system, like rest days).

## 22. Gym mode: larger text and one-handed layout
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: In the gym the phone is propped, sweaty and used with one thumb. A toggle that enlarges the set row (22px numbers, 56px check target), moves Finish and rest controls to the bottom thumb zone and keeps the screen awake is a practical differentiator and fits the owner's wish for an intuitive UI. Owner rule on the compact scale stays for normal mode.
- Changes: domain: none. db: `settings.gymMode` (optional boolean, no migration). ui: a body class scoped to the workout screen only (`.gym` CSS block overriding row height, font size and bottom action bar), toggle in the workout `More` menu and Settings; wake lock already exists.
- Effort: M. Risks: 320px width limits (fewer columns visible, Previous may collapse into a tap sheet); must keep the a11y spec green in this mode.

## 23. Data integrity tools: storage usage, backup verification and restore dry run
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: All data lives in IndexedDB that iOS can evict. The owner already has backups (idea 13) but cannot tell whether a backup file is good. A "Verify a backup file" check (parse, version, counts, newest workout date compared to the app) and a storage panel (`navigator.storage.estimate()`, `persisted()` result, counts per table) build trust, and are the kind of tooling that reads as portfolio-grade.
- Changes: domain: `describeBackup(json)` (pure: version, counts, date range, problems) and `diffBackup(json, current)`. db: read-only counts per table. ui: Data screen sections "Storage" and "Verify a backup", showing "Backup has 212 workouts to 17 Dec; app has 214". If `persisted()` is false, a plain-language warning with the Add to Home Screen tip.
- Effort: S. Risks: `storage.estimate()` numbers are approximate on iOS Safari and may be missing in some versions (show "not available"); never auto-restore.

## 24. Progress report export: CSV of PRs and a printable PDF summary
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: To share with a coach or keep a record, the owner needs more than a raw Strong CSV: best sets per exercise, PR history, weekly volume, body weight trend. A print stylesheet (iOS "Save as PDF" via the share sheet) avoids adding a PDF library and works offline. Calendar (.ics) export of the weekly schedule fits the same menu, so the plan shows in the iOS Calendar.
- Changes: domain: `progressReport(log, range)` returning rows plus `scheduleToIcs(schedule, weeks)` (RFC 5545, weekly `RRULE`, local floating times, no time zone database). db: none. ui: Data > Export report: CSV (via existing `saveTextFile`) and "Print or save as PDF" opening a print-optimised view (`@media print`, light, no chrome); "Add schedule to Calendar" saves a `.ics` file.
- Effort: M. Risks: iOS standalone PWAs cannot call `window.print()` to a file reliably (test; fallback is opening the report in Safari); `.ics` import on iOS needs the Files or share route and cannot update an existing subscription.

## 25. Custom plate sizes, "no timer" rest and picker History entry
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: Three small gaps the loop listed as skipped. Gyms with 1.25 kg, 15 kg or 25 kg plates break the calculator; some exercises (stretches, cardio finishers) need no rest timer at all; and the picker is where the owner chooses a lift, yet idea 1's history sheet is not reachable from it.
- Changes: domain: plate kit editing already exists per unit in `settings.plateKit`; add add/remove size validation and a per-size pair count. `restSec: 0` (or `null`) meaning "no timer" in `restSecFor` and the Rest sheet ("Off"). ui: Settings plate editor rows, "Off" option in the Rest sheet, a small History icon button on picker rows (opens the lazy `ExerciseHistorySheet`). db: none.
- Effort: S. Risks: `0` must not be mistaken for "unset" in `restSecFor`; the plate calculator must handle a limited pair count without looping forever.

## 26. First-run onboarding and sample tour
STATUS: REJECTED (owner, 2026-12-18: did not like the cycle 2 proposals; do not re-propose)
- Why: A new user (or a portfolio reviewer opening the app cold) sees "Level 0, New" and an empty Home. Three short steps (units and bodyweight, weekly goal, Build my plan or Import plan or Skip) get a useful state in under a minute and show off the app. Skippable, shown once.
- Changes: domain: none. db: `settings.onboarded` (optional flag; existing installs, detected by having workouts or routines, are marked done silently so the owner never sees it). ui: a full-screen sheet reusing `Sheet` and existing Settings and BuildPlan components; a "Try with sample data" option that loads clearly labelled demo workouts through the CSV import path, with one-tap undo.
- Effort: M. Risks: demo data must never mix into real stats unnoticed (label and undo are required); must not appear on a restored backup.
