export interface StreakInfo {
  /** Consecutive goal-met weeks (freezes bridge a miss without adding to it). */
  current: number
  longest: number
  freezes: number
  doneThisWeek: number
  remainingThisWeek: number
}

/** Local Monday 00:00 of the week containing `t`. */
export function weekStart(t: number): number {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
}

const nextWeek = (start: number) => {
  const d = new Date(start)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7).getTime()
}

/**
 * Weeks run Monday to Sunday, local time. A week counts if `goal` workouts were done.
 * Every 4th counted week earns a freeze; a missed week spends one if available, else resets the streak.
 * The current week is never a miss: it only adds to the streak once the goal is met.
 */
export function computeStreak(workoutStarts: number[], goal: number, now: number): StreakInfo {
  const perWeek = new Map<number, number>()
  for (const t of workoutStarts) perWeek.set(weekStart(t), (perWeek.get(weekStart(t)) ?? 0) + 1)
  const thisWeek = weekStart(now)
  const doneThisWeek = perWeek.get(thisWeek) ?? 0
  const info: StreakInfo = { current: 0, longest: 0, freezes: 0, doneThisWeek, remainingThisWeek: Math.max(0, goal - doneThisWeek) }
  if (!perWeek.size) return info

  let counted = 0
  for (let w = Math.min(...perWeek.keys()); w <= thisWeek; w = nextWeek(w)) {
    const met = (perWeek.get(w) ?? 0) >= goal
    if (met) {
      info.current++
      counted++
      if (counted % 4 === 0) info.freezes++
      info.longest = Math.max(info.longest, info.current)
    } else if (w < thisWeek) {
      if (info.freezes > 0) info.freezes--
      else info.current = 0
    }
  }
  return info
}
