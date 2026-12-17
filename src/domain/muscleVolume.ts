import { MUSCLE_GROUPS } from './seedExercises'
import { addDays, dayKey } from './streak'
import type { Exercise, Workout, WorkoutSet } from './types'

export type MuscleRange = 7 | 30

/** A set counts fully for an exercise's first (primary) muscle and by this share for each other muscle listed. */
export const SECONDARY_SHARE = 0.5

export interface MuscleVolume {
  /** Working sets per muscle in the range. Every known muscle has an entry, 0 when untrained. */
  sets: Record<string, number>
  /** Working sets in the range whose exercise names no muscle we know (custom or imported). */
  unmapped: number
  /** Working sets in the range, mapped or not. */
  total: number
}

/**
 * Working (non-warm-up, done) sets per muscle for workouts started in the last `days` days including `today`.
 * Primary muscle = 1 set, others 0.5. Exercises that are missing or list no known muscle count as `unmapped`
 * instead of being dropped, so the numbers never silently disagree with the log.
 */
export function setsPerMuscle(
  workouts: Pick<Workout, 'id' | 'startedAt'>[], sets: WorkoutSet[], exercises: Pick<Exercise, 'id' | 'muscleGroups'>[], today: string, days: MuscleRange,
): MuscleVolume {
  const from = addDays(today, -(days - 1))
  const inRange = new Set(workouts.filter((w) => { const k = dayKey(w.startedAt); return k >= from && k <= today }).map((w) => w.id))
  const known = new Set<string>(MUSCLE_GROUPS)
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const out: MuscleVolume = { sets: Object.fromEntries(MUSCLE_GROUPS.map((m) => [m, 0])), unmapped: 0, total: 0 }
  for (const s of sets) {
    if (s.isWarmup || s.completedAt <= 0 || !inRange.has(s.workoutId)) continue
    out.total++
    const muscles = [...new Set((byId.get(s.exerciseId)?.muscleGroups ?? []).filter((m) => known.has(m)))]
    if (!muscles.length) { out.unmapped++; continue }
    muscles.forEach((m, i) => { out.sets[m] += i === 0 ? 1 : SECONDARY_SHARE })
  }
  return out
}

/** Opacity of a muscle at each heat level 0 to 4 (level 0 is the unworked tone). */
export const HEAT_OPACITY = [0.22, 0.42, 0.62, 0.82, 1]

export const HEAT_LABELS = ['None', 'Light', 'Moderate', 'Good', 'High'] as const

/**
 * Heat level 0 to 4 from sets per week: 0 none, 1 under 5, 2 under 10, 3 10 to 20 (the usual
 * recommendation for growth), 4 over 20. A 30-day count is turned into a weekly average first.
 */
export function heatLevel(sets: number, days: MuscleRange): 0 | 1 | 2 | 3 | 4 {
  const perWeek = sets / (days / 7)
  if (perWeek <= 0) return 0
  if (perWeek < 5) return 1
  if (perWeek < 10) return 2
  return perWeek <= 20 ? 3 : 4
}

/** Level per known muscle, for the body figure. */
export function heatMap(v: MuscleVolume, days: MuscleRange): Record<string, number> {
  return Object.fromEntries(Object.entries(v.sets).map(([m, n]) => [m, heatLevel(n, days)]))
}

/** Muscles with no sets in the range, in the standard muscle order. */
export const untrained = (v: MuscleVolume): string[] => MUSCLE_GROUPS.filter((m) => v.sets[m] === 0)

/** Rounds to the nearest half (secondary muscles add halves) and drops a trailing .0. */
export const fmtSets = (n: number) => String(Math.round(n * 2) / 2)
