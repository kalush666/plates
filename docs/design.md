# Plates: design spec

Source of truth for behavior. Short rules live in `CLAUDE.md`.

## Principles
- Pure domain core (`src/domain`), thin DB layer (`src/db`), dumb UI (`src/ui`).
- Game state is a pure function of the workout log; recalculated after any import or edit.
- `unlocks` caches only `{achievementId, unlockedAt}` so each unlock is celebrated once.

## Data (Dexie)
- exercises: id, name, muscleGroups[], equipment, kind (weighted|bodyweight|assisted), isCustom, aliases[]
- workouts: id, startedAt, endedAt, name, notes, source (app|strong|hevy)
- sets: id, workoutId, exerciseId, order, weightKg, reps, rpe?, isWarmup, completedAt
- templates: id, name, exercises[{exerciseId, targetSets, targetReps}]
- settings: unit, weeklyGoal(3), restDefaultSec, bodyweightKg?, lastBackupAt
- unlocks: achievementId, unlockedAt
- draft (in-progress workout): single row, written after every set.

## Gamification
See CLAUDE.md for formulas. Details:
- Volume = weightKg * reps. Assisted: effective load = bodyweight - assist when bodyweight known, else 0 (sets still earn base XP).
- Level from total XP: largest n with 100 * n^1.5 <= XP (level 0 below 100).
- Day streak (see v2 section): a day counts with a workout or a rest day; weeks run Sun-Sat, local. Replaces the v1 weekly streak and freezes.
- PR kinds: e1rm = w * (1 + reps/30), heaviest, repsAtWeight, workoutVolume. Warm-ups never count. A first-ever set of an exercise is not a PR.
- Achievements: first workout; 10/50/100 workouts; 4/12/26-week streaks; bench 1x, squat 1.5x, deadlift 2x bodyweight (needs bodyweight); all muscle groups in one week; 10 t in one workout; plus ~10 more (PR counts, level milestones, variety, volume totals).

## Behavior
Start workout from template / recent / empty; Wake Lock while active. Pre-fill from previous set (first set: last session's numbers). Stepper +-2.5 kg, +-1 rep. Done turns row green and starts rest timer; a record shows "PR" on the row. Rest timer stores end timestamp; +-30 s buttons; sound and flash at zero. Finish shows XP, PRs, unlocks, level-up; Save writes in one transaction. Draft survives reload. Delete uses a 5 s undo bar. From Friday, Today shows workouts still needed this week (number only). `navigator.storage.persist()` on first run; backup reminder after 7 days via share sheet. First run guides adding to Home Screen.

## Import / export
Parse Strong and Hevy CSV by header name. Preview counts, match unknown exercise names once (stored as aliases), import, recalculate, show one "Welcome back" summary. Export: JSON backup + restore, Strong-format CSV.

## Design
See CLAUDE.md tokens. Single column, left aligned, actions in bottom third, sets are hairline-separated rows, no cards/shadows/gradients. Reduced motion respected. WCAG AA.

## Test plan (Vitest, `src/domain/*.test.ts`)
- xp: weighted cap at 25, bodyweight rule, warm-up = 0, bonuses.
- level: boundaries at 100*n^1.5, progress fraction, level 0.
- streak: consecutive days, rest days, reset on a past empty day, today never a miss, future rest ignored, Sunday-Saturday week edges, DST.
- pr: each PR kind, first set not PR, warm-ups ignored, ties are not PRs.
- achievements: each threshold on/off by one; bodyweight-ratio skipped without bodyweight.
- csv: Strong + Hevy by header name, reordered columns, quoted commas, unknown exercises, duration parsing.
- backup: encode/decode round trip, version check, rejects bad input.
- E2E (Phase 8, Playwright WebKit mobile): log workout and finish; reload resumes draft; import fixture.

---

# v2 redesign (approved; phases 9-13 built)

## Why
Screens read as empty (Today: one button) or crowded (You: level, streak, settings, data, achievements on one page). Research (below) points the same way: the home screen shows today's plan with one obvious start action, details sit behind a tap, and the gym test is "one hand, mid-set".

## Rules for every screen
- One primary action, bottom third. At most 3 sections visible; the rest is behind a tap or its own screen.
- Each screen answers one question: Home = what do I train today? Workouts = what are my routines? Progress = am I improving? You = level, streak, settings.
- Look: current palette plus icons, avatar badge and illustrated cards (see Look). Cards are allowed now; shadows and gradients still are not.

## Tabs: Home, Workouts, Progress, You
History and Today merge into Home. Settings, Data and Achievements move to sub-screens of You (rows that open a screen).

## Home (week calendar)
- Week strip Sun to Sat (Liftoff's order), a check under each trained day. Swipe or scroll to the previous or next week (scroll-snap, one week per page). Today is selected on open; a "Today" link appears when you are on another week.
- Each day shows weekday, date and a state: done (filled green), planned (ring), rest (empty), missed (muted ring).
- Below the strip, the selected day: title (routine name, logged workout name, or "Rest day"), muscle-group chips, a compact exercise list, one action.
  - Today, planned: Start workout (pre-filled from the routine). Today, rest: Start empty workout, Choose routine.
  - Future: Choose routine (sets a one-off plan for that date).
  - Any day up to today also offers Rest day (see Day streak).
  - Past, done: summary (time, sets, volume, PRs), Edit, and tap an exercise to see its sets. Past, not done: Log it.
- Friday "to go this week" stays as one number above the strip.
- Muscle groups come from the routine's exercises (planned) or the logged sets (done). Shown as front and back SVG body figures with worked zones highlighted, on the day card and as small thumbnails in a two-week history grid (Liftoff's "Memories") on You. Text chips under the figures for accessibility.
- A sticky "Start a workout" button stays at the bottom of Home. A day with nothing planned shows a "Create schedule" card.
- Day card for a finished workout: name, Complete, duration, total volume, body figures.

## Workouts tab (manage routines)
- List: name, muscle chips, exercise count. Actions: New routine, Import.
- Routine editor: rename, add, remove and reorder exercises (picker reuses the library), target sets and reps per exercise, duplicate, delete (5 s undo).
- Save a finished workout as a routine.
- Weekly schedule: seven rows, weekday to routine or rest. Home reads it; a per-date choice overrides it.
- Import: Strong/Hevy CSV (existing flow) adds history; offer "Create routines from these workouts" grouped by workout name.

## Look (revised)
Keep the current theme and palette: chalk, ink, rubber dark mode (follows system), plate colours, Barlow Condensed and Atkinson. Add playfulness on top:
- Flat, rounded, filled SVG icons in the four plate colours: tabs, routines, achievements, empty states, muscle groups. One shared icon set in `src/ui/icons/`.
- Avatar and level badge at the top of Home: round badge with level, barbell level bar, streak flame with the week count.
- Illustrated cards for routine, day, "Create routine" and "Create schedule" blocks, each with a small icon or illustration. Cards may have a flat fill and rounded corners; still no drop shadows or gradients, and the only non-tap animation stays the plate sliding on at level-up.
- Large filled primary buttons with a lower edge.
- Not included: quests, medals shop, store, coins, ranks, feeds, friends, nutrition.
Keep WCAG AA contrast, 44pt tap targets and reduced motion.

## Day streak (replaces the weekly streak and freezes)
- Counted in days. A day counts if you logged a workout or marked it as a rest day. Today never breaks the streak until it ends.
- Rest day: a "Rest day" button on the selected day card (today or any past day), undoable. Unlimited by choice, so it is on the honour system. Future days cannot be marked.
- A past day with neither a workout nor a rest day breaks the streak; the count restarts at the next counted day. No freezes.
- Home shows a flame with the current day count; You shows current and best. The weekly goal stays as "to go this week" on Fridays and in the week summary.
- Achievements 4/12/26-week streaks become 7/30/100-day streaks.
- Data: `restDays` table (date YYYY-MM-DD local). Streak is derived from the workout log plus rest days. The rule "game state is derived from the log" becomes "from the log and rest days". Implemented in Phase 11 in `domain/streak.ts` with new tests (day boundaries, rest days, backfill, break, best streak).

## Week start
Sunday. Streak weeks, "to go this week" and the strip all use Sunday to Saturday. This changes `domain/streak.ts`, its tests and the CLAUDE.md rule; done in Phase 11 with a migration-free recalculation (state is derived).

## Data changes (Dexie v2)
- restDays: date (YYYY-MM-DD, local).
- templates: existing table, used now (id, name, exercises[{exerciseId, targetSets, targetReps}]).
- settings.schedule: {mon..sun: templateId | null}.
- plan: date (YYYY-MM-DD, local), templateId. One-off override for a date.
- Game state stays derived from the log. Routines and plans never affect XP.

## Phases
9 look refresh (icon set, avatar and level badge, illustrated cards, filled buttons) and new tab shell (You split into sub-screens); 10 routines: data, Workouts tab, editor, import-to-routines; 11 weekly schedule, Sunday week start and Home week calendar; 12 body figures, past-day view and edit, history grid, polish, E2E, ship; 13 "Build my plan" (a few questions generate routines and a schedule).
One phase at a time; commit, then stop.

## Not included
Beyond "Build my plan" (phase 13) there is no recommendation engine. Suggested weights and muscle-recovery picks are possible later phases.

## Research notes
Web searches could not confirm Liftoff's features, so the design follows your description, your four Liftoff screenshots (Home week strip with day card and body figures, Profile history grid, Workouts with Build my plan and Routines) and general patterns. Patterns used: [home screen shows today's plan and one start action](https://superside.com/blog/ux-design-principles-fitness-apps), [home should not overwhelm with choices or data](https://madegooddesigns.com/fitness-app-design/), [design for use one-handed mid-set](https://screensdesign.com/articles/workout-tracker-app-design-examples/), [return users to the active session](https://developer.apple.com/design/human-interface-guidelines/workouts.md). Existing apps with a weekly planner or Schedule tab (e.g. [Weekly Gym Planner](https://apps.apple.com/us/app/-/id6746048070), [GroLift](https://apps.apple.com/app/id6825001977)) are the closest match to the calendar.

## v3 redesign: density, workout screen, Home (PROPOSAL, awaiting approval; nothing built)

Decisions from the owner: compact density; one list of collapsible exercise cards; type weight and reps in the field; Home leads with today's workout card.

Research basis: Apple HIG minimum tap target 44x44pt (rows may shrink to it, no smaller); gym use is one-handed, dim, mid-set, so confirm a set with one big tap, pre-fill last weight/reps, auto-start rest, keep numbers glanceable. Hevy/Strong-style apps keep set rows tight and use filled inputs.

### Size scale (all screens)
- Body 15px, secondary 13px, headings Barlow Condensed 22px (screen title 28px), hero numbers 40px+.
- Rows and buttons 44px tall (never less); icons 20px in rows, 24px in the tab bar; card padding 12px, gaps 8px; corner radius 12px.
- Inputs: filled wells (darker than card), 40px tall with a 44px tap area, no outlines.

### Workout screen
- Top bar (44px): clock, workout name (tap to rename), Finish pill. Notes and Discard move into a "..." menu.
- Exercise card: 40px thumb, name, last result on one line. Current exercise expanded; finished ones collapse to "Bench press - 3 sets - 80 kg top" and re-open on tap.
- Set row (44px): set number (tap = warm-up), PREVIOUS (muted, tap to copy), kg field, reps field, check. Fields are number inputs (inputMode decimal / numeric), select-all on focus, pre-filled from last time. Check marks the set, tints the row, starts rest.
- Rest timer: slim pill above the footer (time, -30, +30, skip), not a full-height block.
- Footer: Add exercise as a tonal bar; Finish stays in the top bar.

### Home (Liftoff-inspired, our dark palette)
1. Slim header: level badge + barbell XP bar, flame streak.
2. Week strip (Sunday first), scroll-snap, selected day outlined.
3. Today hero card: routine name, muscle figure (front/back), exercise list with thumbnails (first 4, "+n more"), big Start button. Done day shows summary and Edit/Repeat in a menu; rest day and empty day show one clear action.
4. History: compact rows (date, name, volume, muscle dots).
5. Install tip and backup nudge become one dismissible banner at most, shown below the hero, not above it.

### Other tabs
Workouts: routine rows 64px with thumbnails; Progress and You: same scale, cards instead of bare text, Memories grid unchanged.

### Decisions (owner)
- Overall goal: intuitive and clean; nothing else specific to add from the Liftoff screenshots.
- Previous column shows last session's same set (tap to copy).
- Build in two steps: (1) Home plus the size scale across the app, review screenshots; (2) workout screen.
- Status: design awaiting final approval before step 1 starts.

## Batch A features (approved ideas)

### Exercise history (idea 1)
Sheet (`ui/ExerciseHistory.tsx`, lazy-loaded so uPlot only loads on open) with records (est. 1RM, heaviest, best volume in the display unit), an e1RM chart and every past session newest first: date, workout name, volume, each set as `weight × reps`, `@RPE` when logged, a PR pill where that set set a record then, `W` for warm-ups. Entry: "History" in the tools row of an expanded exercise on the workout screen, and a History pill next to the exercise picker on Progress. Pure logic in `domain/history.ts` (reuses `findPrs`), read-only query in `db/history.ts`, no schema change.

### Plate calculator (idea 2)
"Plates" in the exercise tools row (weighted exercises) opens a sheet: total weight (pre-filled from the first unfinished set), the plates for one side drawn in plate colours and written out ("Each side: 1 × 25, 1 × 5"), and a note when the plates cannot make the weight exactly ("closest loadable"). `domain/plates.ts` `platesPerSide(target, bar, available)` picks the fewest plates that reach the heaviest loadable weight not above the target (exact, not greedy). Settings has Bar weight and a chip per plate size (`settings.plateKit[unit]`, values in the display unit, defaults 20 kg bar / 45 lb bar). Assumes any number of pairs per size.

### RPE per set (idea 3)
Off by default; Settings > "Log effort (RPE)" (a switch). When on, every working set gets a second line under its row: chips 6 to 10, tap again to clear (`domain/logger.ts` `setRpe`, stored in the existing `WorkoutSet.rpe`). Warm-ups have none. RPE shows as `@8` in exercise history and goes out in the Strong CSV export (column RPE) and in backups; imports already carried it. XP, PRs and charts ignore it.

### Personal-record celebration (idea 4)
Tapping Done on a set that breaks a record (only that tap triggers it; reloads never replay it): the row flashes plate yellow for 1.4 s and the PR tag pops, a two-note chime plays (if audio was unlocked by the tap; no vibration on iOS PWAs), and a polite live region announces "New personal record. Heaviest 60 → 65 kg". The row keeps a note with old and new values ("Heaviest 60 → 65 kg · Est. 1RM ...") and the yellow PR tag. Reduced motion removes the flash and pop (global rule); the note still shows. The Finish summary lists each record with its previous best. Pure: `domain/pr.ts` `findPrs` now returns `details` (kind, before, after) and `volumeDetail`; `domain/prText.ts` `describePr` formats a line in the display unit; `db/game.ts` `draftPrDetails`.

### Per-exercise rest timer (idea 6)
`Exercise.restSec` (optional, seconds) overrides `settings.restDefaultSec`; `domain/rest.ts` `restSecFor` resolves it (ignores 0, negatives and more than 15 min). The workout screen's tools row shows "Rest 1:30" per exercise (opens a sheet of chips: Default plus 0:30 to 5:00), the routine editor has the same button per exercise, and tapping Done starts the timer with the resolved time. The timer still stores an end timestamp. Dexie v3 (no index change; adds `restSec`, `showRpe`, `plateKit`), backup version 3 (older files still restore; a non-numeric `restSec` is rejected).

## Batch B features (approved ideas)

### Set types, tags and notes (idea 7)
Tap the set number to open a "Set N" sheet: Type (Normal, Warm-up, Drop set, Failure), quick tags (Easy, Hard, Grind, Pain, Slow tempo, Paused) and a note (200 characters). The number shows `W`, `D` or `F` for a typed set; tags and note appear as one line under the row (tap to edit) and in exercise history and the edit-workout sheet. XP and records: warm-up stays 0 XP and never counts toward records; drop and failure sets are ordinary working sets (full XP, count for PRs, volume and Previous). `WorkoutSet.isWarmup` stays authoritative; `setType` (`drop` / `failure`, plus `warmup` mirroring it), `note` and `tags` are optional (`domain/setTypes.ts`, `setSetType`/`setSetNote`/`toggleSetTag` in `domain/logger.ts`). Dexie v4 upgrade fills `setType` for existing sets and the draft; backup version 4 (old files restore). Strong CSV export writes `W`/`D`/`F` in Set Order (other sets are numbered) and tags plus note in Notes; import reads `D`/`F` (Strong) and `dropset`/`failure` (Hevy). Not built: an exercise-level note.

### Weekly summary and recap (idea 8)
Pull-based, no notifications. `domain/weekSummary.ts` `weekSummary(input, startKey)` is pure: workouts against the goal, rest days (a workout day is not also a rest day), the seven days, working sets, volume and the change against the week before, PRs, XP and the best lift (highest est. 1RM working set); XP and PRs come from `analyze()` so they match the Finish screen. Two entries: (1) Home banner (the existing `.notice` slot, no layout change) "Last week: 2 of 3 workouts, 1 PR" with See recap (opens a sheet) and a dismiss x, shown only Sunday to Tuesday when last week had a workout or rest day and it was not dismissed (`settings.recapDismissed` holds the week start, optional, so no schema change); (2) You > Weekly recap shows this week so far with Earlier week / Later week buttons.

### Muscle heat map (idea 9)
Progress > Muscles: front and back body figures (`BodyFigure` with a `heat` prop) shaded in five steps of plate blue (None, Light, Moderate, Good, High) by working sets per week, 7 days or 30 days (30-day counts are averaged per week), a legend, a "Not trained" line for muscles with no sets, and a Show table button (Muscle, Sets, Level) for exact numbers and screen readers (the figure itself has a text label of the same numbers). `domain/muscleVolume.ts` `setsPerMuscle`: warm-ups and unfinished sets are skipped; the first muscle of an exercise counts 1 set, the others 0.5 (the library lists the main muscle first). Fallback for poor data: muscles outside the 11 known groups are ignored, and sets on exercises with no known muscle are counted as "unmapped" and reported in a line under the figures instead of vanishing. No db change.

### Rest-day and streak upgrades (idea 10)
In-app only (a PWA cannot push without a server), and the streak rules are unchanged (workout or rest day counts, a past day with neither resets, today never breaks it, no freezes). Three additions:
- Home: after 6 pm local, when there is a streak and today has no workout or rest day, a banner in the existing notice slot (no new layout) says "Your day streak is at risk" with a one-tap "Rest day" (the same undoable action as the day card). `streakAtRisk(info, now)` in `domain/streak.ts`.
- You: a "Best streak" tag beside the streak when the running streak equals the longest ever and is 2 days or more (`isBestStreak`), and a "Streak calendar" sub-screen: a month table (Sunday first) with workout days filled blue, rest days dashed, today outlined, Earlier/Later month buttons and the month's counts (`monthGrid` in `domain/calendar.ts`; every cell has a text equivalent for screen readers).
- Not built: a Rest day shortcut on the Finish summary. A finished workout already counts for the day, so there is nothing to shortcut.

### Supersets and circuits (idea 5)
Between two expanded exercise cards a full-width bar offers "Superset with <next exercise>" (links them) or, when they are already linked, "Unlink" (cuts the group there; a group left with one exercise dissolves). In the routine editor each card has Superset and Unlink buttons in its Rest row. Linked exercises sit in one block with a plate-blue bar down the left and a label ("Superset", or "Circuit" for 3 or more) with the rule "rest after the last exercise". Linking the last exercise of a block with the next one extends it. Rest: tapping Done starts the rest timer only when no later exercise of the group still has an unfinished set (`restAfterSet`), so a round A1, B1 rests once, after B1; uneven set counts still rest after the final set. Blocks do not auto-collapse until every exercise in them is done. Data: optional `groupId` on `WorkoutSet` and on routine entries; `domain/logger.ts` (`linkWithNext`, `unlinkExercise`, `exerciseBlocks`, `restAfterSet`, `tidyGroups`) and the same helpers in `domain/routines.ts`. A group needs two or more neighbouring exercises: removal, unlinking and reordering drop groups that fall apart. Routines carry groups both ways (editor buttons, `draftFromRoutine`, `routineFromSets`) and Repeat keeps them. Dexie v5 (no index change), backup v5 (optional fields; older files restore). The Strong CSV export has no superset concept and ignores `groupId` (tested: output is byte-identical). Not built: reordering exercises inside a workout, history or Progress grouping.

## Batch C features (approved ideas)

### Body weight and measurements log (idea 11)
You > Body. One entry per day (`BodyEntry`, Dexie v6 table `body` keyed by date): weight (kg) and optional waist, chest, hips, arm and thigh (cm; lb users see and type inches, `cmToDisplay`/`displayToCm`). A chart (the existing `Chart`, one metric at a time via a dropdown) needs two points, with Latest and Change over 30 days beside it (`domain/body.ts`: `cleanEntry`, `bodySeries`, `recentChange`, `latestWeight`). "Log today" and every entry open one sheet (Date, Weight, Measurements, Save, Delete with the 5 s undo bar); saving a day that already has an entry replaces it, and values outside a believable range (weight 20-400 kg, measurements 5-300 cm) are refused with a message. Consistency: `db/body.ts` keeps `settings.bodyweightKg` equal to the newest logged weight (the log wins; deleting the newest falls back to the one before; with no weights logged the Settings value is left alone). Backup version 6 adds an optional `body` list (older files restore; non-numeric values are rejected). Photos were NOT built: they would need Blob storage that cannot go into the JSON backup, so they would silently not survive a restore, and iOS can evict IndexedDB; `STATUS: PARTIAL`.

### Smart suggestions: next weight and deload hint (idea 12)
A tappable hint at the top of an expanded weighted exercise (not bodyweight or assisted), built from its last four finished sessions (`db/repo.ts` `recentSessions`). `domain/suggest.ts` `suggestNext` is pure and deterministic double progression with a rep ceiling of 10 (routine targets are a single number, so no range field): (1) every working set at last session's top weight reached 10 reps: "Try 62.5 kg" (+2.5 kg, or +5 lb for lb users); (2) otherwise, with 4+ sessions where none of the last 3 beat the best e1RM of the earlier ones: "Deload to 90%" (rounded to the step); (3) otherwise "Aim for N reps at W" (one more than the weakest set). Progress beats deload. The chip shows only while the exercise has an unfinished set and applying it would change something; tapping it writes weight (and reps for the reps hint) to the unfinished sets only (`patchOpenSets`). Typed values are never changed without a tap, and finished sets are never touched. Settings > "Suggest next weight" turns it off (`settings.suggestions`, on by default, optional so backups need no version bump).

### Backup that is easier to trust (idea 13)
You > Data now opens with a Backup card: a headline ("Not backed up yet", "Last backup today", "Last backup 9 days ago"), one sentence, a primary "Back up now" button and a note that each backup needs a tap (iOS apps cannot write to Files or iCloud silently; the File System Access API does not exist in Safari). `domain/reminders.ts`: `backupStatus` (empty, never, due after 7 days, ok), `daysAgoText` (calendar days), `backupFileName` ("Plates backup 2026-12-17 1830.json": local time, no colons, unique per minute so Files never has to rename) and `backupReminderText` (Home notice: "Last backup 9 days ago. Your workouts are only on this phone."). `ui/backup.ts` `backUpNow()` is the single path for Data and the Home notice: the share sheet opens (a download elsewhere), and the last-backup time is stored only after the file was handed over, not when the share sheet was cancelled (`saveTextFile` returns `saved` or `cancelled`; the file itself carries the new time). The separate "Export backup" row is gone; Restore, Strong CSV import and export stay. Not built: a Finish-screen backup prompt (the Home notice and Data card cover it), an Apple-Health-style export (not possible from a PWA).

### Shortcuts and deep links (idea 14)
PWAs cannot ship iOS widgets (they need a native extension from the App Store), so Plates offers links instead. `domain/links.ts` `parseLink`/`linkHash`: `#/start` (empty workout), `#/today` (the routine planned for today, else an empty workout), `#/rest-day` (marks today; it only ever marks, so opening the link twice is harmless) and `#/routine/<id>`. `App.tsx` `DeepLinks` handles the hash on launch and on `hashchange`, clears it first so a reload does not repeat it, and runs `db/links.ts` `runLink`. A workout already in progress is never replaced (the status bar says so); an unknown routine id says "That routine no longer exists". The status bar (`useUndo`) takes messages without an undo now. You > Shortcuts lists the full address of each quick action and of every routine with a Copy button, and three setup steps: Safari > Share > Add to Home Screen from the link, or Shortcuts app > Open URLs. The page is honest about the catch: iOS may open links in Safari, which keeps its own copy of the data apart from the installed app; this needs checking on a real iPhone (it cannot be tested here). The web manifest also declares `shortcuts` (Start workout, Rest day) for long-press menus on Android and desktop; iOS ignores them. No native widgets.

### Quests and medals (idea 15)
Design first. The owner declined this once and approved it later, so it stays small, flat and quiet: no points shop, no timers that nag, no leaderboards, no network, no streak pressure.
- Weekly quests: every Sunday-to-Saturday week has three quests: always "Finish N workouts" (N = weekly goal), plus two that rotate through a pool of five: do 30 working sets, train 4 muscle groups, set a personal record, log 5 different exercises, try a new exercise (first working set ever). The two are picked by week number (`questIdsFor`), so they are the same on every device and for past weeks. Progress is measured from the log (`questReport`, pure, built on `analyze`); warm-ups never count. Past weeks are judged with today's goal. Quests give no XP and do not change levels, streaks or achievements.
- Medals: six permanent medals earned from quest history: First quest, Questing (10 quests), Quest veteran (50), Perfect week (all three in one week), Four perfect weeks, Steady month (goal quest four weeks in a row). They are ids `medal-*` in the existing `unlocks` table (only timestamps are cached; whether a medal is earned is always derived). Existing achievements are untouched.
- Where: You > Quests and medals (this week's three quests with a flat progress bar and "n / target", totals, then the medal list with date or Locked, same row style as Achievements). The Finish summary lists quests this workout completed ("Quest complete") and new medals under "Unlocked". Home is unchanged. Opening the screen records medals that are already earned (with that day's date) so the Finish screen only celebrates what the workout just caused; imports record them silently like achievements.
- Data: no schema or backup change (unlocks are already backed up).
Implementation: `domain/quests.ts` (`questIdsFor`, `questWeek`, `questReport`, `newlyDone`, `MEDALS`), `db/quests.ts` (`loadQuests`, `syncMedals`), `db/game.ts` `finishWorkout` adds `quests` and `medals` to the summary, `ui/Quests.tsx`, Finish summary sections "Quest complete" and "Unlocked".

## Plan import (owner request)
You > Data > "Import plan" opens a file picker for a plan file (JSON, `format: "plates-plan"`, `version: 1`), then a bottom sheet previews the weekly schedule (7 days, Sunday first) and every routine (exercise, sets x reps, rest, superset) with Cancel and "Import N routines". Nothing is saved before that tap; a bad file shows a red `role=alert` message under the Data list and opens nothing.
File format (documented in `domain/planFile.ts`): `routines: [{ name, exercises: [{ name, sets, repsMin?, repsMax, restSec?, superset? }] }]` and `schedule`: 7 entries, each a routine name or null. `repsMax` becomes the routine's `targetReps`; `repsMin` is kept in the optional `repsMin` field of the routine entry (shown in the preview; typing a new target in the routine editor drops it). `restSec` (10-900) sets the exercise's own rest time (overwrites an existing one; undo restores it). Entries with the same `superset` label that sit next to each other become one group. Names resolve by exact name or alias, else by the only library exercise containing every word; anything else becomes a custom exercise with muscle group and equipment guessed from keywords (`inferExercise`). Alternatives ("Squat or hack squat") are not modelled: the file names the exercise it means.
Saving (`db/importPlan.ts`) is one transaction over templates, exercises and settings: existing routines stay; a routine with the same name and identical content is reused (importing a file twice adds nothing); same name with other content gets " (plan)"; `settings.schedule` is replaced (undo restores it). Workouts, sets and all other settings are never touched. Undo (5 s bar) removes added routines and custom exercises and restores schedule and rest times. Owner's own plan: `fixtures/my-split.md` (text) and `fixtures/my-split.plan.json` (Day 1-7 on Sunday-Saturday, 120 s rest on compounds, 60 s on isolation, Day 7 curl + pushdown superset, hanging leg raise 3 x 15).

## Cycle 2 fixes (review findings)
- Workout screen: each exercise header has the thumb, name and sub line (muscle, rep target such as "8-12 reps", last session), a chevron and one 44px "More for <exercise>" button that opens a sheet (`ui/ExerciseMenu.tsx`) with History, Rest time (shows the value) and Plates (barbell equipment only). The old tools row is gone. The next-weight hint is one line ("Try 47.5 kg" and a short reason, tap to apply). The set number is drawn as a small outlined box so it reads as tappable (opens the set sheet). Column title is "Prev".
- RPE (when switched on): the 6-10 chips show only for a set that is done and whose RPE is being chosen (right after Done, or after tapping its "RPE 8" value); picking a value closes the row and leaves a compact "RPE 8" link under the set; tapping the chosen chip clears it.
- Routine start: `draftFromRoutine` keeps the rep target per exercise (`draft.targets`, shown in the header and used as the rep ceiling of the hint) and starts each set at the weight of the same set last time, so the prefill matches the Previous column. The hint reason names what really happened ("All sets hit 12 reps last time").
- Home: when today's card has its own Start button (a planned routine) the fixed "Start workout" bar is hidden, and the card button reads "Start" (accessible name "Start <routine>"). Only one banner shows at a time (`pickNotice`: streak at risk, weekly recap, backup, Home Screen tip).
- Offline: the service worker also precaches the latin woff2 fonts (`vite.config.ts`).
- History sheet stats show their unit. Medal dates use the short app date format and come from the log (`medalDates`: end of the week the medal was first reached, capped at today). The Finish screen's level bar shows real progress inside the new level (`FinishSummary.levelProgress`) instead of a full bar.
- Backup version 7 (slim): `exercises` holds only custom exercises (and bundled ones whose core fields differ or that the app no longer ships); `exerciseTweaks` lists a bundled exercise's own rest time and extra aliases. Restore re-adds the bundled library (`db/library.ts` `bundledExercises`) before applying tweaks, so files from versions 1 to 6 (full exercise list) still restore, and files before version 4 get `setType` backfilled from `isWarmup`. The file for a user with history shrank from about 826 KB to a few KB plus the log.

## Exercise reorder, swap and notes in a running workout (idea 16)
- Where: the per-exercise "More for <exercise>" sheet (`ui/ExerciseMenu.tsx`) now lists Move up, Move down, Swap exercise, Note, History, Rest time, Plates. Move stays open so repeated moves are one tap each; up/down buttons, no drag. The first exercise cannot move up, the last not down (disabled rows).
- Reorder (`domain/exerciseEdit.ts` `moveExercise`, `canMoveExercise`): moves by block, so a superset or circuit moves as one unit (the rows say "with superset"); `order` is renumbered across all sets, so the order is stored in the draft and `restAfterSet` (rest after the last exercise of the round) follows the new order.
- Swap (`swapExercise`, `canSwapExercise`): opens the picker titled "Swap exercise", pre-filtered to the exercise's main muscle (clear it to see all). Sets already done stay under the original exercise, so history, PRs and XP per exercise id do not change; sets not done yet move to the new exercise, keep their group (a superset stays one block, the old exercise stays beside the new one when it keeps a done set), type and place, and are re-filled from the new exercise's last session (`lastSets`, set n gets last session's set n, extra sets the last one, no history = 0 kg). The rep target moves with them. A swap needs a set that is not done and a target not already in the workout (shown as an error). The note of an exercise that has no set left is dropped.
- Exercise note: `Workout.exerciseNotes?: Record<exerciseId, string>` (max 200 characters), edited in a sheet (`ui/ExerciseNote.tsx`, saved as you type) and shown as one line under the exercise header (tap to edit), also while the card is folded. Finish keeps only notes of exercises that have a done set (`pruneNotes`). Shown in the exercise History sheet per session, editable per exercise in the past-workout editor (`db/workoutEdit.ts` `setLoggedExerciseNote`), and in the Strong CSV export: the note goes in the Notes column of the exercise's first row (before that set's own note); the layout is unchanged.
- Storage: Dexie v7 (no index change; optional field, no rewrite), backup version 8 (`exerciseNotes` optional and validated; older files restore without notes). XP derivation is unchanged.

## Lock-screen rest alert (optional Web Push, owner request)
Why: an installed iPhone web app is frozen when the phone locks, so no local timer can notify when rest ends. The owner chose real Web Push through a tiny self-deployed server. This deliberately relaxes "no backend, no network calls", under strict conditions:
- OFF by default and entirely optional. With the switch off or no Worker URL, the app makes zero network calls (guarded by `restPushActive`, E2E asserts no request reaches the Worker).
- Only a push subscription (endpoint and keys), a delay in seconds (1 to 900) and a random id are sent. Never workouts, exercises or weights. The subscription lives in the browser; it is not stored in Dexie and never backed up. `settings.restPush` (`enabled`, `workerUrl`) is not in backups either, and a restore keeps the device's own value.
- Failures are silent apart from a small status line in Settings. They never block logging. The in-app beep and flash stay as before, and the rest end time stays derived from the stored end timestamp.

Parts:
- Worker `workers/rest-push` (Cloudflare Worker, one SQLite-backed Durable Object per timer id with one alarm, one more object holding the Worker's own VAPID key pair made on first use). Endpoints: `POST /schedule {id, subscription, delaySec}`, `POST /cancel {id}`, `GET /vapid-public-key`, `GET /health`. On the alarm it sends an EMPTY Web Push with `Authorization: vapid t=<ES256 JWT>,k=<public key>` (aud = push service origin, exp 12 h), `TTL: 600`, `Urgency: high`; 404/410 deletes the schedule, 429/5xx retry up to 3 times. Input is size limited, rate limited (30/min/IP per instance), and the endpoint must be https on a known push host (web.push.apple.com, fcm.googleapis.com, updates.push.services.mozilla.com, *.notify.windows.com), so it is not an open relay. `ALLOWED_ORIGIN` is optional (default any origin; the Worker only pushes to subscriptions made with its own key). The owner deploys it from the Cloudflare dashboard (import repository, root `workers/rest-push`, deploy command `npx wrangler deploy -c wrangler.toml`); no keys or secrets to paste. Steps: `workers/rest-push/README.md`.
- Settings > "Rest alert on lock screen (push)": Worker URL field, switch, Send test (5 s push), status line, short setup help. Turning the switch on, from the tap: `Notification.requestPermission()`, then `GET /vapid-public-key`, then `pushManager.subscribe({userVisibleOnly: true, applicationServerKey})`. Status texts cover an unsupported browser, "add to Home Screen first" (iOS tab), permission denied, Worker unreachable or refusing.
- Workout: when `draft.restEndsAt` appears or changes (Done, +30, -30) the app schedules `ceil(remaining)` seconds under a fresh random id and cancels the previous one; when it disappears (Skip, Dismiss, Finish, Discard) it cancels with a keepalive fetch. A rest over 900 s is not scheduled (the Worker limit). Reloading mid-rest does not schedule twice.
- Service worker: `public/push-sw.js` through workbox `importScripts`. The `push` handler always calls `showNotification('Rest over', {body: 'Next set', tag: 'rest', renotify: true})` (iOS requires a visible notification per push); `notificationclick` focuses or opens the app.
- Needs iOS 16.4 or newer and the app added to the Home Screen and opened from its icon; the permission prompt must come from a tap.
- Not verified: real delivery on an iPhone (needs a deployed Worker and a phone). Unit tests cover the Worker logic (validation, JWT signature, scheduling, HTTP layer), the app rules and the service worker script; E2E uses a mocked Worker and a fake PushManager.

