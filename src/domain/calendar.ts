import { addDays, dayKey } from './streak'

export type DayState = 'done' | 'rest' | 'planned' | 'missed' | 'empty'

/** The seven YYYY-MM-DD keys of the week starting at `startKey` (a Sunday). */
export const weekKeys = (startKey: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(startKey, i))

/** Weekday index of a key, 0 = Sunday. */
export function weekdayOf(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12).getDay()
}

/**
 * Routine planned for a date: a one-off choice for that date wins (null = explicitly none),
 * otherwise the weekly schedule for that weekday.
 */
export function plannedFor(date: string, plans: Map<string, string | null>, schedule: (string | null)[] | undefined): string | null {
  if (plans.has(date)) return plans.get(date) ?? null
  return schedule?.[weekdayOf(date)] ?? null
}

export function dayState(o: { date: string; today: string; hasWorkout: boolean; isRest: boolean; planned: string | null }): DayState {
  if (o.hasWorkout) return 'done'
  if (o.isRest) return 'rest'
  if (o.planned) return o.date >= o.today ? 'planned' : 'missed'
  return 'empty'
}

/** Start and end (exclusive) of a local day as epoch ms. */
export function dayRange(key: string): [number, number] {
  const [y, m, d] = key.split('-').map(Number)
  return [new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime()]
}

export const sameDay = (t: number, key: string) => dayKey(t) === key

export type MonthCell = { date: string; day: number; state: 'workout' | 'rest' | 'none' | 'future'; today: boolean }

/** Sunday-first weeks of a month for the streak calendar. Days outside the month are null. `month` is 0 to 11. */
export function monthGrid(year: number, month: number, workoutDays: Set<string>, restDays: Set<string>, today: string): (MonthCell | null)[][] {
  const first = new Date(year, month, 1, 12)
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (MonthCell | null)[] = Array<null>(first.getDay()).fill(null)
  for (let day = 1; day <= count; day++) {
    const date = dayKey(new Date(year, month, day, 12).getTime())
    const state = date > today ? 'future' : workoutDays.has(date) ? 'workout' : restDays.has(date) ? 'rest' : 'none'
    cells.push({ date, day, state, today: date === today })
  }
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}
