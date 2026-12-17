# Plates

Gamified workout tracker. Installable iOS PWA, offline, no backend. Full spec: `docs/design.md`.

## Stack
Vite + React + TS (strict), Dexie + `useLiveQuery`, vite-plugin-pwa, uPlot, Vitest, Playwright (mobile Safari), Cloudflare Pages.
No backend, accounts, analytics, or network calls after install.

## Layout
- `src/domain/`: pure TS, no browser APIs (XP, level, streak, PR, achievements, CSV parsers, backup). 100% unit-tested.
- `src/db/`: Dexie schema + repository functions.
- `src/ui/`: React screens. The UI never computes scores; it calls the domain.
- `fixtures/`: sample Strong/Hevy CSV exports.

## Commands
- `npm run dev` / `npm run build` / `npm test` (Vitest) / `npm run e2e` (Playwright, pass `--trace off`)
- `npm run typecheck`

## Rules
- Weights stored in kg, converted for display only.
- Game state is DERIVED from the workout log and rest days. Only `unlocks` timestamps are cached.
- Rest timer stores an end timestamp, never a countdown.
- Dates: weeks run Sunday to Saturday, local time. Day keys are local `YYYY-MM-DD` (`dayKey()`).

## Gamification
- Set XP: 10 + floor(volume/100) capped at 25. Bodyweight: 10 + floor(reps/5). Warm-up: 0 (drop and failure sets earn full XP). A weighted set with 0 kg (no weight typed) earns 0 set XP.
- Bonus: +50 per finished workout, +100 per PR.
- XP to reach level n = 100 * n^1.5.
- Day streak: a day counts if a workout was logged or it is marked as a rest day (unlimited, undoable; today or earlier). A past day with neither resets it; today never breaks it. No freezes. Weekly goal only drives the "to go this week" line.
- PRs per exercise: e1RM (Epley), heaviest weight, most reps at a weight, best workout volume. Nothing in an exercise's first workout is a PR; 0 kg weighted sets never set a reps record.
- ~20 achievements (streak ones at 7/30/100 days), no leaderboards.

## Design
Chalk #ECEFF1, Ink #16202B, Steel #8A96A3, plate red #D7263D / blue #1E5AA8 / yellow #F2C230 / green #2E8B57.
Dark: rubber #202427. Barlow Condensed (numbers/headings), Atkinson Hyperlegible (body). Sentence case.
No shadows or gradients. Level bar is a barbell; only non-tap animation is the plate sliding on at level-up.
Tabs: Home, Workouts, Progress, You. Tap targets >= 44pt. Cards are allowed (flat fill, rounded); still no shadows or gradients.

## Phases
0 plan, 1 scaffold, 2 logging, 3 exercise library, 4 rest timer, 5 gamification, 6 progress, 7 import/export, 8 polish+ship.
v2 (see `docs/design.md`, v2 redesign): 9 look + tab shell, 10 routines + Workouts tab, 11 schedule, Sunday week, day streak with rest days, Home calendar, 12 body figures, past-day edit, ship, 13 Build my plan.
One phase at a time; commit, then stop.

## Conventions learned
- Draft edits go through `mutate()` in WorkoutScreen: read the latest draft from Dexie, apply a pure `domain/logger` fn, write back. Never edit from stale React state.
- Destructive actions (delete workout, remove set, discard) act immediately and call `useUndo()` for a 5 s undo bar.
- Rest timer: `restEndsAt` lives on the draft row (survives reload). Done starts it from `settings.restDefaultSec`; un-doing a set leaves it running. `unlockAudio()` must run inside the Done tap (iOS).
- Gamification: `domain/game.ts` `analyze()` derives everything from the log; `db/game.ts` `finishWorkout()` saves, writes new `unlocks` and returns the Finish summary in one transaction. PR bonus (+100) is per set that sets any record (not per kind), plus one per exercise for a best-workout-volume record.
- Progress: `domain/progress.ts` builds one point per workout per exercise (e1RM / heaviest / volume, warm-ups ignored); `ui/Chart.tsx` wraps uPlot and reads theme colours from CSS vars. Stored kg, converted with `toDisplay` at the UI edge.
- Import/export: `domain/csv.ts` parses Strong/Hevy by header name (Strong files do not state their unit, so the preview asks). Workout ids derive from start time + name, so re-importing a file adds nothing. Unknown exercise names are mapped once and stored as aliases. `db/importExport.ts` `applyImport()` and `restoreBackup()` are single transactions; restore returns the previous data for the undo bar. Backups never include the draft. `fixtures/` samples were written from the known formats, not real exports.
- Phase 8: `useWakeLock()` in WorkoutScreen; `storage.persist()` on launch; `ui/Notices.tsx` shows the Home Screen tip (until dismissed or installed) and the 7-day backup nudge (`domain/reminders.ts`). In async `mutate()` callbacks never read `e.target.value`; capture it first (React resets controlled inputs). E2E: `e2e/`, projects `mobile-safari` (CI) and `mobile-chromium` (set `CHROMIUM_PATH` where WebKit is missing).
- Phase 9: tabs are Home (level badge, Today, History), Workouts (placeholder until Phase 10), Progress, You (rows open Achievements, Settings, Data sub-screens). Icons live in `ui/icons.tsx` (flat filled, plate colours, decorative). Cards use `--card`; primary `.btn` is plate blue with a lower edge. `mutate()` in WorkoutScreen runs in one Dexie rw transaction so quick edits queue. E2E: wait for the exercise you click (seeding is async).
- Phase 10: routines are `templates` rows. Pure edits/derivations in `domain/routines.ts`; `db/routines.ts` has CRUD, `startRoutine` (weights from last session), `saveWorkoutAsRoutine`, `createRoutinesFromWorkouts` (latest workout per name). Routine editor edits via a rw transaction like `mutate()`.
- Phase 11: Dexie v2 adds `restDays` and `plan` (one-off routine per date; null = none). `settings.schedule` = routine id per weekday, Sunday first. Pure helpers in `domain/calendar.ts`, reads/writes in `db/schedule.ts`. Home = LevelBadge (flame = day streak) + WeekStrip (scroll-snap pages, selection follows the visible week) + DayCard. Any transaction that calls `loadGame` must include `d.restDays`. Backup is version 2 (restDays, plans optional so v1 files still restore).
- Phase 12: `ui/BodyFigure.tsx` draws front/back SVG figures from muscle names (`domain/muscles.ts` derives them from sets; routines use `routineMuscles`). DayCard offers Edit (`WorkoutEditor`, `db/workoutEdit.ts`), Repeat, Delete, and Log a workout on an empty past day (draft started that day; `doneTime()` stamps its sets with that day; `finishWorkout(f, db, clock)` takes the real clock). You shows `Memories`, the last two weeks.
- Phase 13: `domain/planBuilder.ts` `buildPlan(answers, library, newId)` is pure and deterministic (days, goal, experience, gear -> routines + weekday schedule; repeat days rotate candidates). `db/buildPlan.ts` `applyPlan`/`undoPlan` save routines and replace `settings.schedule` in one transaction. UI: `ui/BuildPlan.tsx`, entered from the Workouts tab.
- Phase 14 look (v3): compact scale (15px text, 44px rows, pill actions, card rows). Home = level bar + week strip + today hero card (exercise preview) + Recent + banners. Workout screen: sticky top bar (clock, ⋯ menu with Discard, Finish), collapsible flat `.ex-card` sections per exercise (hairline divider, 36px thumb, no card fill), each set one table row with plain numbers (no boxed fields, blue underline on focus, round check), set rows = set, Previous (tap copies last session same set, `lastSets`), typed kg and reps (`NumField`, keeps own text while typing), check. E2E relies on aria-labels "Done", "Set N weight (kg)", "More" menu.
- Picker/workout polish: ExercisePicker has Recent (last 5 used), muscle and equipment filters, A-Z headings when browsing (`recentExercises`, `groupByLetter` in `domain/exercises.ts`). WorkoutScreen shows `WorkoutClock` (from `startedAt`, hidden for back-dated logs) and a notes field (captured before `mutate`).
- Exercise library: `ensureSeed` adds the 80 hand-written exercises (ids `ex-*`); `db/library.ts` `ensureLibrary()` lazily adds ~860 more (ids `fed-*`) from `src/data/exerciseDb.json` and fills `image` from `src/data/exerciseImages.json`. Both are generated by `scripts/build-exercise-db.py` (inputs: free-exercise-db JSON, public domain; wger exercise and image JSON). Thumbnails (144x96 webp in `public/ex/`) are free-exercise-db's photos, used with the maintainers' permission (per the app owner; its README calls rights unclear, so keep their reply), with wger photos (CC, name-matched) as fallback; `source` in `exerciseImages.json` is `fed` or `wger`, and only wger entries are listed on Credits. Exercises without a photo show a muscle icon (`ExerciseThumb`). Credits screen is under You. New photos need author + licence in `exerciseImages.json`.
- Phase 15 (reviewer fixes): `NumField` clamps to `max` (weight 1000 kg, reps 999) and shows the clamped number; weighted sets with 0 kg show an empty box with a `kg` placeholder (`blankZero`). Workout hit areas are real 44px columns/buttons. Routine cards: Start + Edit, Copy/Delete in a `⋯` menu. Undo bar clears on tab change (`ClearUndoOnChange`). Level 0 shows "New"/"Just starting".
- Phase 17 UI/a11y pass (every screen one look: flat sections, hairline dividers, 44px controls). Tokens in `:root`: `--hair` (dividers), `--edge` (control borders, >= 3:1), `--field`, `--link`/`--focus`/`--danger`/`--accent-text` (pass AA as text on both themes); never use `--line`/`--steel` for text or new control borders. Building blocks: `.list.flat` + `.stack` rows, `.pill` / `.pill.primary` actions, `.icon-btn.bare`, `.empty-state` (flat, centred), `ui/Select.tsx` (all dropdowns), `ui/Sheet.tsx` (every bottom sheet: `role=dialog`, focus in, Tab kept inside, Escape and tap-outside close, focus returns) and `Glyph` for every control icon (text glyphs like x or the angle quote are banned; `Icon` stays for decorative plate-colour art). Back buttons are `<button class="back" aria-label="Back to X">` with `Glyph back`. Undo bar lives in an always-present `role=status` region (`.undo-region`). Every screen has one h1 (hidden `.sr-only` where the design has none); only the visible Home week page is focusable (`inert` on the rest). No text under 12px. `e2e/a11y.spec.ts` guards this (axe on every screen in dark and light, tap targets, text size, focus styles, dialogs, reduced motion, 320px at 200% text); keep it green when adding a screen.
- Batch A (approved ideas): Settings is `ui/Settings.tsx` (weekly goal, weight unit, bodyweight, default rest, plus the options of later ideas). `settings.unit` (kg/lb) is display only: every weight the UI shows goes through `toDisplay`/`fmtWeight`, every typed weight through `toKg` (`domain/units.ts`); stored weights, records and XP stay kg.
- Batch A features: exercise history (`domain/history.ts`, `db/history.ts`, lazy `ui/ExerciseHistorySheet`), plate calculator (`domain/plates.ts` exact fewest-plates, kit per unit in `settings.plateKit`), RPE opt-in (`settings.showRpe`, `setRpe` in logger, chips row inside the set row), PR moment (`findPrs` returns `details` with old/new, `describePr`, `draftPrDetails`; the pulse fires only from the Done tap in `toggle`), per-exercise rest (`Exercise.restSec`, `restSecFor`, `db/exercises.ts`). Dexie is v3 and backup v3 (`restSec`, `showRpe`, `plateKit` optional, v1/v2 files still restore). Workout tools row (`.ex-tools`: History, Rest, Plates) sits under each expanded exercise. Set rows can hold extra full-width children (`.rpe-row`, `.pr-note`) with `grid-column: 1 / -1`. Accessible name of a control must contain its visible text (axe label-content-name-mismatch).
- Batch B (ideas 7-10, 5): Set types: `WorkoutSet.isWarmup` is the XP/record switch, `setType` (`domain/setTypes.ts` `setTypeOf`), `note` and `tags` are optional extras edited in `ui/SetSheet.tsx` from the set number. Dexie is v5 (v4 upgrade fills `setType`; v5 adds optional `groupId`) and backup v5. Weekly recap: `domain/weekSummary.ts` (pure, reuses `analyze`), `db/recap.ts`, `ui/WeekRecap.tsx`; Home banner in `Notices.tsx` (Sun-Tue, `settings.recapDismissed`), You > Weekly recap (`RecapScreen`). Muscle heat map: `domain/muscleVolume.ts` (primary muscle 1 set, others 0.5, unmapped counted separately), `ui/MuscleHeat.tsx` on Progress, `BodyFigure` takes `heat` levels 0-4. Streak upgrades: `streakAtRisk` (>= 18:00, streak > 0, today uncounted) drives a Home notice with a Rest day button; `isBestStreak` tag in You; `ui/StreakCalendar.tsx` (`monthGrid`). Streak rules above are unchanged. Supersets: `groupId` on sets and routine entries; `restAfterSet` (rest only after the last exercise of the round), `linkWithNext`/`unlinkExercise`/`exerciseBlocks` in `domain/logger.ts` and `domain/routines.ts`; CSV export ignores groups.
