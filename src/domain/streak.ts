export interface StreakInfo {
  /** Consecutive counted days up to today. A day counts if a workout was logged or it was marked as a rest day. */
  current: number
  longest: number
  /** Whether today already counts. */
  todayCounted: boolean
  doneThisWeek: number
  remainingThisWeek: number
}

const p2 = (n: number) => String(n).padStart(2, '0')

/** Local calendar date as YYYY-MM-DD. */
export function dayKey(t: number): string {
  const d = new Date(t)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
}

/** Local noon of a YYYY-MM-DD key (noon avoids DST edge cases when adding days). */
export function keyToTime(key: string): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12).getTime()
}

export const addDays = (key: string, n: number): string => {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + n, 12).getTime())
}

/** Local Sunday 00:00 of the week containing `t`. Weeks run Sunday to Saturday. */
export function weekStart(t: number): number {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()).getTime()
}

/**
 * Day streak. Days with a workout or a rest day count. A past day with neither resets the run;
 * today is never a miss, it only adds once it counts. Days after today are ignored.
 * Also reports the weekly goal progress for the "to go this week" line.
 */
export function computeStreak(workoutStarts: number[], restDays: string[], goal: number, now: number): StreakInfo {
  const today = dayKey(now)
  const counted = new Set<string>(restDays)
  for (const t of workoutStarts) counted.add(dayKey(t))
  const thisWeek = weekStart(now)
  const doneThisWeek = workoutStarts.filter((t) => weekStart(t) === thisWeek && t <= now).length
  const info: StreakInfo = {
    current: 0, longest: 0, todayCounted: counted.has(today),
    doneThisWeek, remainingThisWeek: Math.max(0, goal - doneThisWeek),
  }
  const days = [...counted].filter((k) => k <= today).sort()
  if (!days.length) return info
  let run = 0
  for (let k = days[0]; k <= today; k = addDays(k, 1)) {
    if (counted.has(k)) { run++; info.longest = Math.max(info.longest, run) }
    else if (k < today) run = 0
  }
  info.current = run
  return info
}

/** Local hour from which an uncounted day shows the "streak at risk" line. */
export const AT_RISK_HOUR = 18

/**
 * True when there is a streak to lose and today has neither a workout nor a rest day yet, and it is evening.
 * In-app only: it is shown when the app is opened (a PWA cannot push without a server).
 */
export function streakAtRisk(info: Pick<StreakInfo, 'current' | 'todayCounted'>, now: number): boolean {
  return !info.todayCounted && info.current > 0 && new Date(now).getHours() >= AT_RISK_HOUR
}

/** The running streak is the longest ever (and more than one day), so it is a personal best right now. */
export const isBestStreak = (info: Pick<StreakInfo, 'current' | 'longest'>): boolean => info.current >= 2 && info.current >= info.longest
