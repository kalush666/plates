import { effectiveLoad, volume } from './xp'
import type { Exercise, PrKind, Workout, WorkoutSet } from './types'

export const e1rm = (weightKg: number, reps: number) => weightKg * (1 + reps / 30)

/** A record that was broken: the old best and the new value (load in kg, or reps for repsAtWeight; volume in kg). */
export interface PrDetail { kind: PrKind; before: number; after: number; /** repsAtWeight: the load the reps were done at. */ weightKg?: number }

export interface PrResult {
  /** Set-level records, by set id. */
  sets: Map<string, PrKind[]>
  /** The same records with the previous best, by set id. */
  details: Map<string, PrDetail[]>
  /** Best-workout-volume records, keyed `${workoutId}:${exerciseId}`. */
  volume: Set<string>
  /** Old and new best volume for each key in `volume`. */
  volumeDetail: Map<string, PrDetail>
}

interface Best { e1rm: number; heaviest: number; repsAt: Map<number, number>; volume: number }
const EPS = 1e-9

/**
 * Walks the log oldest to newest. A record must strictly beat the previous best (ties are not PRs),
 * warm-ups never count, and nothing in an exercise's first workout is a PR (no earlier history to beat).
 * `workouts` must contain every workout that `sets` refer to.
 */
export function findPrs(
  workouts: Pick<Workout, 'id' | 'startedAt'>[],
  sets: WorkoutSet[],
  exercises: Map<string, Pick<Exercise, 'kind'>>,
  bodyweightKg?: number,
): PrResult {
  const started = new Map(workouts.map((w) => [w.id, w.startedAt]))
  const ordered = sets
    .filter((s) => !s.isWarmup && started.has(s.workoutId))
    .sort((a, b) => started.get(a.workoutId)! - started.get(b.workoutId)! || a.workoutId.localeCompare(b.workoutId) || a.order - b.order)

  const best = new Map<string, Best>()
  const firstWorkout = new Map<string, string>()
  const out: PrResult = { sets: new Map(), details: new Map(), volume: new Set(), volumeDetail: new Map() }
  const perWorkout = new Map<string, { workoutId: string; exerciseId: string; total: number }>()
  const wkOrder: string[] = []

  for (const s of ordered) {
    const kind = exercises.get(s.exerciseId)?.kind ?? 'weighted'
    const load = effectiveLoad(s, kind, bodyweightKg)
    const b = best.get(s.exerciseId)
    if (!firstWorkout.has(s.exerciseId)) firstWorkout.set(s.exerciseId, s.workoutId)
    const hits: PrDetail[] = []
    if (b && firstWorkout.get(s.exerciseId) !== s.workoutId) {
      if (load > 0 && e1rm(load, s.reps) > b.e1rm + EPS) hits.push({ kind: 'e1rm', before: b.e1rm, after: e1rm(load, s.reps) })
      if (load > 0 && load > b.heaviest + EPS) hits.push({ kind: 'heaviest', before: b.heaviest, after: load })
      if ((load > 0 || kind !== 'weighted') && s.reps > (b.repsAt.get(load) ?? 0)) hits.push({ kind: 'repsAtWeight', before: b.repsAt.get(load) ?? 0, after: s.reps, weightKg: load })
    }
    if (hits.length) { out.sets.set(s.id, hits.map((h) => h.kind)); out.details.set(s.id, hits) }
    const nb = b ?? { e1rm: 0, heaviest: 0, repsAt: new Map<number, number>(), volume: 0 }
    nb.e1rm = Math.max(nb.e1rm, e1rm(load, s.reps))
    nb.heaviest = Math.max(nb.heaviest, load)
    nb.repsAt.set(load, Math.max(nb.repsAt.get(load) ?? 0, s.reps))
    best.set(s.exerciseId, nb)

    const key = `${s.workoutId}:${s.exerciseId}`
    if (!perWorkout.has(key)) { perWorkout.set(key, { workoutId: s.workoutId, exerciseId: s.exerciseId, total: 0 }); wkOrder.push(key) }
    perWorkout.get(key)!.total += volume(load, s.reps)
  }

  // Workout volume is judged once a workout's sets are all in, in workout order.
  const seen = new Set<string>()
  for (const key of wkOrder) {
    const { exerciseId, total } = perWorkout.get(key)!
    const b = best.get(exerciseId)!
    if (seen.has(exerciseId) && total > b.volume + EPS) { out.volume.add(key); out.volumeDetail.set(key, { kind: 'workoutVolume', before: b.volume, after: total }) }
    seen.add(exerciseId)
    b.volume = Math.max(b.volume, total)
  }
  return out
}
