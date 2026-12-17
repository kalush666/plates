# Ideas (ranked by value to one person training in a gym)

Every item is `STATUS: PROPOSED` until the owner changes it. Not built until `APPROVED`. Do not re-propose REJECTED items. Out of scope: Home design, compact scale, dark theme.

Existing already (do not duplicate): typed kg/reps, Previous column, rest timer, PR detection, Build my plan, CSV import/export, exercise thumbnails, Memories grid. `WorkoutSet.rpe` exists in the data and logger but has no UI.

## 1. Exercise history screen
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Tap an exercise (in the workout, picker or Progress) to see every past session, best sets, PRs and the e1RM chart in one place. Hevy and Strong both have this; it is the screen you open mid-workout to decide today's weight.
- Changes: domain: reuse `progress.ts` plus a per-exercise `bestSets`/`sessions` selector. db: read-only query by exerciseId. ui: new `ExerciseHistory` sheet, entry from the exercise card name and from Progress.
- Effort: M. Risks: none for offline; keep chart lazy-loaded.

## 2. Plate calculator
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: At the bar you need "what plates per side for 82.5 kg". Hevy and Strong include it; saves mental maths.
- Changes: domain: pure `platesPerSide(target, bar, available)` (greedy, handles kg/lb). settings: bar weight (20 kg default) and plate inventory. ui: small sheet from the weight field (long-press or a plate icon) drawing plates in plate colours.
- Effort: S. Risks: gyms differ (15 kg bars, 1.25 plates), so settings must be editable.

## 3. RPE (or reps in reserve) per set
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Autoregulation is common in strength training; the field already exists, only the UI is missing. Lets progress charts and suggestions use effort.
- Changes: domain: none (rpe already in `updateSet`); csv import already may carry RPE. ui: optional RPE chip row (6 to 10) revealed from the set's long-press or a settings toggle so the compact row stays clean. Export in Strong CSV.
- Effort: S. Risks: extra tap in the logging flow; keep it opt-in.

## 4. Personal-record celebration moment
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Playful feel is a stated goal and PR detection already exists. A short flat "PR" burst on the set row and a summary of old vs new record at Finish makes PRs feel earned.
- Changes: ui only plus a small domain helper that returns the previous record value for the set (`pr.ts` already knows it). Honour reduced motion; haptics are not available in iOS PWA, so use a quick visual pulse and optional beep via existing `beep.ts`. Note: design rule says the only non-tap animation is level-up plate; a PR flash is triggered by a tap (Done), so it fits.
- Effort: S. Risks: no `navigator.vibrate` on iOS Safari.

## 5. Supersets and circuits
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Many lifters pair exercises; today every exercise is a separate card and rest timers run after each set.
- Changes: domain: optional `groupId` on routine exercises and `WorkoutSet`/draft exercises; logger fn `linkExercises`. Dexie schema bump (v3) plus backup version bump, optional field so old backups restore. ui: link button in the exercise card menu, linked cards shown with a shared accent bar; rest timer starts only after the last exercise of the group.
- Effort: L. Risks: schema migration, CSV export has no superset concept (ignore on export), many touch points in WorkoutScreen.

## 6. Per-exercise rest timer
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Squats need 3 min, curls 60 s. A single global default (`restDefaultSec`) is a blunt tool.
- Changes: domain/db: optional `restSec` per exercise (stored on exercise row or per routine entry), resolved before `settings.restDefaultSec`. ui: field in the exercise card menu and the routine editor. Keep storing an end timestamp.
- Effort: S. Risks: iOS suspends timers in background; already solved by end timestamp, but sound only plays while the app is open.

## 7. Per-set notes, set types and quick tags
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Mark drop sets, failure sets or "left shoulder pinched". Strong and Hevy support set types (warm-up, drop, failure) and exercise notes.
- Changes: domain: `setType: 'normal'|'warmup'|'drop'|'failure'` (replace boolean via migration, keep `isWarmup` derived for XP rules) and exercise-level note on the draft. db: schema bump. ui: tap the set number to cycle/choose type; note icon on the exercise card.
- Effort: M. Risks: XP rules in `xp.ts` treat warm-up as 0; drop/failure must stay full XP. Migration needs tests.

## 8. Weekly summary and recap
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Reinforces the streak mechanics the owner cares about: workouts vs goal, rest days used, total volume, PRs, XP gained, best lift. Shown on Sunday (new week) as a dismissible card on Home banner area or under You.
- Changes: domain: pure `weekSummary(log, restDays, weekStart)` using existing Sunday-Saturday helpers. ui: card plus a shareable-as-image option later. No notifications.
- Effort: M. Risks: iOS PWA cannot send reliable local reminders offline, so it must be pull-based (shown when opened).

## 9. Volume per muscle heatmap and weekly sets per muscle
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Answers "did I neglect legs?" Reuses `BodyFigure.tsx` and `muscles.ts`; show sets per muscle over the last 7 or 30 days with intensity colouring and a table behind a tap (accessibility).
- Changes: domain: `setsPerMuscle(sets, exercises, range)`. ui: new card on Progress. No db change.
- Effort: M. Risks: muscle mapping quality of the imported library (fed-* exercises) varies; fall back gracefully.

## 10. Rest-day and streak mechanics upgrades
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Day streak and rest days are the owner's headline mechanic, but today there is no feedback beyond a flame count. Ideas that keep "no freezes, honour system": a "streak at risk" line on Home after 6 pm local if today has neither workout nor rest day; a personal best-streak badge; a streak calendar heat view under You; undo-able "Rest day" shortcut from the workout finish summary.
- Changes: domain: `streak.ts` already derives current and best; add `atRisk(now, ...)`. ui: Home line (inside existing banner slot, no new Home layout), You streak calendar.
- Effort: S to M. Risks: no push notifications in an installable iOS PWA when closed (Web Push needs a server, which the project forbids), so reminders are in-app only.

## 11. Body weight and measurements log (optional photos)
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: JEFIT and Fitbod track body weight, and `settings.bodyweightKg` already feeds assisted lifts and bodyweight-ratio achievements; a log makes that value live and shows a trend chart.
- Changes: domain: `BodyEntry {date, weightKg, waist?, chest?, ...}` and a trend selector. db: new table (Dexie v3), included in backup (optional field). ui: Progress or You sub-screen, chart via existing `Chart.tsx`. Photos: stored as Blobs in IndexedDB, only if the owner wants them.
- Effort: M (L with photos). Risks: photos grow storage and backup JSON size (need separate zip or skip photos in JSON); iOS may evict IndexedDB if `persist()` is denied.

## 12. Smart suggestions: next weight and deload hint
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Strong/Hevy pre-fill last numbers; Fitbod suggests progressions. A simple, deterministic double-progression rule (hit top of rep range on all sets, so +2.5 kg) shown as a muted "Try 82.5" hint in the Previous column area keeps it explainable and offline. Complements Build my plan.
- Changes: domain: `suggestNext(lastSets, targetReps, increment)` pure and tested; a deload hint after 3 stalled sessions. ui: hint text, tap to apply. No db change.
- Effort: M. Risks: must never overwrite the typed value silently; routine targets (`targetReps`) are a single number, not a range, so a range field may be needed.

## 13. Backup that is easier to trust: auto export and iCloud-friendly file
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Offline-only data on iOS can be evicted or lost with the device. Current backup is manual share sheet plus a 7-day nudge.
- Changes: domain: add an optional Apple-Health-style CSV/JSON export of workouts (date, duration, volume) alongside the existing Strong CSV and backup JSON; ui: "Backup after every finished workout?" toggle that opens the share sheet from the Finish summary with one tap; show last backup age prominently. File System Access API is not available on iOS Safari, so it stays share-sheet based.
- Effort: S. Risks: cannot write silently to Files on iOS; every backup needs a tap. Apple Health cannot be written from a PWA.

## 14. Home Screen widgets and Shortcuts alternative
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: A lock-screen "streak" or "today's workout" widget would suit the streak focus, but PWAs cannot ship iOS widgets. Documented here so the loop does not retry it; an in-app alternative is a pinned "Today" deep link (`/#start`) users can add via the iOS Shortcuts app to open the app straight into the workout.
- Changes: ui: hash route handling for `#start` and `#rest-day`; no domain change.
- Effort: S. Risks: native widgets are impossible without an iOS wrapper app (out of scope: no backend, no store).

## 15. Quests and medals (owner declined earlier)
STATUS: APPROVED (owner, 2026-12-17: build all 15, after the UI/UX pass is finished)
- Why: Mentioned only for completeness. Not recommended. The existing ~20 achievements plus the day streak already cover the gamification the owner wants; revisit only if the owner asks.
- Effort: L.
