import { e1rm } from './pr'
import { weekStart } from './streak'
import type { Exercise, Workout, WorkoutSet } from './types'
import { effectiveLoad, volume } from './xp'

export type Metric = 'e1rm' | 'heaviest' | 'volume'
export interface Point { t: number; v: number }

/**
 * One point per workout for one exercise, oldest first. Warm-ups are ignored.
 * e1rm / heaviest: best working set that day. volume: sum of weight x reps.
 * Points with no load (e.g. plain bodyweight reps) are dropped for load-based metrics.
 */
export function exerciseSeries(
  workouts: Pick<Workout, 'id' | 'startedAt'>[], sets: WorkoutSet[], exerciseId: string,
  kind: Exercise['kind'], metric: Metric, bodyweightKg?: number,
): Point[] {
  const started = new Map(workouts.map((w) => [w.id, w.startedAt]))
  const perWorkout = new Map<string, number>()
  for (const s of sets) {
    if (s.exerciseId !== exerciseId || s.isWarmup || !started.has(s.workoutId)) continue
    const load = effectiveLoad(s, kind, bodyweightKg)
    const v = metric === 'e1rm' ? e1rm(load, s.reps) : metric === 'heaviest' ? load : volume(load, s.reps)
    const cur = perWorkout.get(s.workoutId)
    perWorkout.set(s.workoutId, cur === undefined ? v : metric === 'volume' ? cur + v : Math.max(cur, v))
  }
  return [...perWorkout]
    .map(([id, v]) => ({ t: started.get(id)!, v }))
    .filter((p) => p.v > 0)
    .sort((a, b) => a.t - b.t)
}

/** Workout counts for the last `weeks` weeks (Mon-Sun, local), oldest first, ending with the current week. */
export function weeklyCounts(starts: number[], weeks: number, now: number): Point[] {
  const counts = new Map<number, number>()
  for (const t of starts) counts.set(weekStart(t), (counts.get(weekStart(t)) ?? 0) + 1)
  const out: Point[] = []
  const cur = new Date(weekStart(now))
  for (let i = weeks - 1; i >= 0; i--) {
    const t = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 7 * i).getTime()
    out.push({ t, v: counts.get(t) ?? 0 })
  }
  return out
}

export interface SeriesStats { first: number; latest: number; best: number; change: number }

export function seriesStats(points: Point[]): SeriesStats | undefined {
  if (!points.length) return undefined
  const first = points[0].v, latest = points.at(-1)!.v
  return { first, latest, best: Math.max(...points.map((p) => p.v)), change: latest - first }
}
