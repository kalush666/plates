import { weekKeys } from './calendar'
import { analyze, type GameInput } from './game'
import { e1rm } from './pr'
import { addDays, dayKey } from './streak'
import { effectiveLoad, volume } from './xp'

export type RecapDay = 'workout' | 'rest' | 'none'

export interface WeekSummary {
  /** Sunday and Saturday of the week, YYYY-MM-DD. */
  start: string
  end: string
  workouts: number
  goal: number
  goalMet: boolean
  restDays: number
  days: { date: string; state: RecapDay }[]
  /** Working sets (warm-ups excluded). */
  sets: number
  volumeKg: number
  prevVolumeKg: number
  prs: number
  xp: number
  /** The working set with the best estimated 1RM this week (weighted lifts first, then any load). */
  best?: { exerciseId: string; weightKg: number; reps: number }
}

/**
 * Summary of the Sunday to Saturday week starting at `startKey` (a Sunday). Pure: it only reads the log.
 * XP and PRs come from the same `analyze()` as everywhere else, so they match the Finish screen.
 */
export function weekSummary(input: GameInput, startKey: string): WeekSummary {
  const keys = weekKeys(startKey)
  const inWeek = new Set(keys)
  const prevKeys = new Set(weekKeys(addDays(startKey, -7)))
  const game = analyze(input)
  const kindOf = new Map(input.exercises.map((e) => [e.id, e.kind]))
  const mine = input.workouts.filter((w) => inWeek.has(dayKey(w.startedAt)))
  const ids = new Set(mine.map((w) => w.id))
  const days = new Set(mine.map((w) => dayKey(w.startedAt)))
  const rest = new Set((input.restDays ?? []).filter((k) => inWeek.has(k) && !days.has(k)))

  const volOf = (inRange: (t: number) => boolean) => {
    const started = new Map(input.workouts.map((w) => [w.id, w.startedAt]))
    let v = 0
    for (const s of input.sets) {
      const t = started.get(s.workoutId)
      if (t === undefined || s.isWarmup || !inRange(t)) continue
      v += volume(effectiveLoad(s, kindOf.get(s.exerciseId) ?? 'weighted', input.bodyweightKg), s.reps)
    }
    return v
  }

  let sets = 0, prs = 0
  let best: WeekSummary['best']; let bestScore = 0
  for (const s of input.sets) {
    if (!ids.has(s.workoutId) || s.isWarmup) continue
    sets++
    if (game.prs.sets.has(s.id)) prs++
    const load = effectiveLoad(s, kindOf.get(s.exerciseId) ?? 'weighted', input.bodyweightKg)
    const score = e1rm(load, s.reps)
    if (score > bestScore) { bestScore = score; best = { exerciseId: s.exerciseId, weightKg: s.weightKg, reps: s.reps } }
  }
  for (const key of game.prs.volume) if (ids.has(key.split(':')[0])) prs++
  let xp = 0
  for (const id of ids) xp += game.xpByWorkout.get(id) ?? 0

  return {
    start: startKey, end: keys[6], workouts: mine.length, goal: input.weeklyGoal, goalMet: mine.length >= input.weeklyGoal,
    restDays: rest.size,
    days: keys.map((date) => ({ date, state: days.has(date) ? 'workout' : rest.has(date) ? 'rest' : 'none' })),
    sets, volumeKg: volOf((t) => inWeek.has(dayKey(t))), prevVolumeKg: volOf((t) => prevKeys.has(dayKey(t))), prs, xp,
    ...(best ? { best } : {}),
  }
}

/** Volume change against the week before, in whole percent. Undefined when there is nothing to compare to. */
export function volumeChangePct(s: Pick<WeekSummary, 'volumeKg' | 'prevVolumeKg'>): number | undefined {
  return s.prevVolumeKg > 0 && s.volumeKg > 0 ? Math.round(((s.volumeKg - s.prevVolumeKg) / s.prevVolumeKg) * 100) : undefined
}

/**
 * Whether Home offers last week's recap: in the first three days of a new week (Sunday to Tuesday), when last week had a
 * workout or a rest day and has not been dismissed. Pull-based: it is only ever shown when the app is opened.
 */
export function recapDue(now: number, prev: Pick<WeekSummary, 'start' | 'workouts' | 'restDays'>, dismissed?: string): boolean {
  return new Date(now).getDay() <= 2 && prev.start !== dismissed && prev.workouts + prev.restDays > 0
}
