import type { Exercise, WorkoutSet } from './types'

export const WORKOUT_BONUS = 50
export const PR_BONUS = 100

/**
 * Load used for volume and records. Weighted: the bar weight. Assisted: bodyweight minus assist
 * (0 when bodyweight is unknown). Bodyweight exercises: weightKg is added load, normally 0.
 */
export function effectiveLoad(s: Pick<WorkoutSet, 'weightKg'>, kind: Exercise['kind'], bodyweightKg?: number): number {
  if (kind !== 'assisted') return s.weightKg
  return bodyweightKg === undefined ? 0 : Math.max(0, bodyweightKg - s.weightKg)
}

export const volume = (load: number, reps: number) => load * reps

/** Set XP, before bonuses. Warm-ups earn nothing, and neither does a weighted set with no weight entered (0 kg). */
export function setXp(s: Pick<WorkoutSet, 'weightKg' | 'reps' | 'isWarmup'>, kind: Exercise['kind'], bodyweightKg?: number): number {
  if (s.isWarmup) return 0
  if (kind === 'weighted' && s.weightKg <= 0) return 0
  if (kind === 'bodyweight') return 10 + Math.floor(s.reps / 5)
  const v = volume(effectiveLoad(s, kind, bodyweightKg), s.reps)
  return Math.min(25, 10 + Math.floor(v / 100))
}
