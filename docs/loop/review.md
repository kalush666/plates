# Review (reviewer pass, 390x844 dark, 320 dark, 390 light, offline reload)

Method: built app, Playwright walk of Home, Workouts, Build my plan, workout, picker, Finish, Progress, You and sub-screens. No console errors or page errors, no horizontal overflow at 320px, offline reload works (shell and data load). Screenshots: `/tmp/claude-0/s/712520771097/scratchpad/review/` (NN-*.png, e-*.png).

## P0 broken
None found.

## P1 clearly bad
1. Workout screen, new set rows start at 0 kg / 8 reps. A first set of a new exercise with no history logs 0 kg and Done still awards XP (+60 XP for a 1-set 0 kg workout, summary "1 set, 0 kg"; `08-workout-logging.png`, `10-home-day-card.png`). Fix: leave kg empty (placeholder) until typed, disable the check (or shake) while kg is empty on weighted exercises; award no set XP for 0 kg weighted sets in `domain/xp.ts`.
2. Workouts tab and Build my plan: the fixed bottom action bar (Create routine / Create plan) covers list content; last row and the "Your other routines stay." line are clipped under the bar and tab bar (`11-workouts-tab.png`, `12-build-my-plan.png`). Fix: bottom padding on the scroll area equal to bar height plus tab bar, or make the action part of the list end.
3. Settings is nearly empty and misses basics: no kg/lb toggle, no rest timer default, no week start; only Weekly goal and Bodyweight (`16-settings.png`; `settings.unit` and `restDefaultSec` exist in the data model but have no UI). Fix: add unit segmented control and rest time stepper (needs owner approval per loop rules, but they are existing settings).
4. Tap targets below 44px in the workout screen (measured with getBoundingClientRect at 390 and 320 widths): More 44x40, Finish 83x40, kg/reps fields 40 high, check 40x40, set-number 28x44, remove (x) 24x44, + Add set 40 high, rest -30/+30 36 high, Skip 42 wide, workout name input 33 high. Design says 44 minimum. Fix: keep 40px visual well but pad the hit area to 44 (min-height 44 on buttons, widen set number and remove to 44 wide).
5. Progress, empty/low data: chart axis labels render as "0" with a slashed zero font glyph and tick dates crowd (`13-progress.png`); with only a 0 kg set the exercise card says "No weighted sets for this exercise yet." under a large dead area. Fix: empty-state card with an icon and one-line prompt; check Barlow zero style in uPlot axes (use body font for axis labels).

## P2 polish
6. Workout title long name is cut with no ellipsis or wrap (`e-320-dark-workout.png`); use text-overflow ellipsis or let it wrap to 2 lines; the name input is 33px high.
7. Collapsed exercise card shows "1 set · 0 kg top" with an arrow glyph that is tiny (`08-workout-logging.png`); use a 20px chevron icon and a 44px tap row. Also the card collapses automatically after Done on another exercise while the user may still want to edit; confirm intent.
8. Toast (Undo bar) from an earlier action ("Plan created", "Marked as rest day") is still visible on later screens, overlapping the picker list and Home bottom (`02-home-empty.png`, `05-picker.png`). Fix: clear undo bar on route change or after the 5 s timeout regardless of screen; place it above the tab bar.
9. Picker: create-custom form footer shows a hard band behind the Back and Create buttons that clips the muscle chips (`e-after-create.png`); add padding-bottom to the scroll area. The "Create" row for no results is a plain row; make it a clear primary row ("Create 'x' as custom exercise").
10. Picker rows: muscle label is right aligned at 13px and low contrast (steel on card, about 4.2:1, below AA 4.5). Raise secondary text colour a step in dark and light.
11. Finish summary: large empty area, no workout totals (time, sets, volume) or PR list besides XP; "Save as routine" looks like a list row not an action; use two pill actions and a stats row (`09-finish-summary.png`).
12. PR badge appears inconsistently on a first-ever workout (set 5 62.5 kg badge, set 2 100 kg none; `e-sets.png`). Suppress PR badges when there is no prior history for the exercise or show them consistently.
13. Home: level badge shows "0" and "Level 0 / 100 XP" for a brand new user; show Level 1 start or label "New". Install tip, backup nudge and Start workout stack below Recent leaving the hero far from the thumb on small phones; acceptable but the tip repeats on every launch until dismissed.
14. You tab: Memories grid cells have large empty vertical gap between dates and figures (`14-you.png`); tighten the row height.
15. Light theme: works, no contrast failures seen; thumbnails keep white boxes on dark photos which look harsh in dark mode (`08-workout-logging.png`, bench press thumb). Add 8px radius and a 1px border or dim image slightly in dark.
16. Workouts routine cards: four 40px pill buttons per card (Start, Edit, Copy, Delete) crowd the card and place Delete next to Copy; move Copy/Delete into a "..." menu, keep Start prominent (`11-workouts-tab.png`).
