import type { Workout, WorkoutSet } from './types'

/** In-progress workout. Sets with completedAt === 0 are not done yet. */
export interface DraftWorkout {
  workout: Workout
  sets: WorkoutSet[]
}

export interface Seed {
  weightKg: number
  reps: number
}

export const WEIGHT_STEP_KG = 2.5
export const REP_STEP = 1
const DEFAULT_SEED: Seed = { weightKg: 0, reps: 8 }

export const isDone = (s: WorkoutSet) => s.completedAt > 0

export function startDraft(id: string, name: string, now: number): DraftWorkout {
  return { workout: { id, startedAt: now, endedAt: 0, name, notes: '', source: 'app' }, sets: [] }
}

/** Exercise ids in the order they were first added. */
export function exerciseOrder(d: DraftWorkout): string[] {
  return [...new Set([...d.sets].sort((a, b) => a.order - b.order).map((s) => s.exerciseId))]
}

export function setsFor(d: DraftWorkout, exerciseId: string): WorkoutSet[] {
  return d.sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.order - b.order)
}

/**
 * Pre-fill rule: copy the previous set of this exercise in the current workout;
 * for the first set, use `history` (numbers from the last session); else defaults.
 */
export function addSet(d: DraftWorkout, exerciseId: string, id: string, history?: Seed): DraftWorkout {
  const prev = setsFor(d, exerciseId).at(-1)
  const seed: Seed = prev ? { weightKg: prev.weightKg, reps: prev.reps } : (history ?? DEFAULT_SEED)
  const order = d.sets.reduce((m, s) => Math.max(m, s.order + 1), 0)
  const set: WorkoutSet = {
    id, workoutId: d.workout.id, exerciseId, order,
    weightKg: seed.weightKg, reps: seed.reps, isWarmup: false, completedAt: 0,
  }
  return { ...d, sets: [...d.sets, set] }
}

export function updateSet(d: DraftWorkout, setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'isWarmup'>>): DraftWorkout {
  return { ...d, sets: d.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }
}

/** Tapping Done again un-does it. */
export function toggleDone(d: DraftWorkout, setId: string, now: number): DraftWorkout {
  return { ...d, sets: d.sets.map((s) => (s.id === setId ? { ...s, completedAt: isDone(s) ? 0 : now } : s)) }
}

export function removeSet(d: DraftWorkout, setId: string): DraftWorkout {
  return { ...d, sets: d.sets.filter((s) => s.id !== setId) }
}

/** Stepper maths. Rounds to avoid 0.1+0.2 float noise; never below `min`. */
export function step(value: number, delta: number, min = 0): number {
  return Math.max(min, Math.round((value + delta) * 100) / 100)
}

/** Start a draft that repeats a past workout's exercises, sets pending. */
export function draftFromSets(id: string, name: string, now: number, past: WorkoutSet[], newId: () => string): DraftWorkout {
  const sets = [...past].filter((s) => !s.isWarmup).sort((a, b) => a.order - b.order).map((s, i): WorkoutSet => ({
    id: newId(), workoutId: id, exerciseId: s.exerciseId, order: i,
    weightKg: s.weightKg, reps: s.reps, isWarmup: false, completedAt: 0,
  }))
  return { ...startDraft(id, name, now), sets }
}

/** Last working set of an exercise's most recent session, from sets sorted oldest to newest. */
export function seedFromHistory(history: WorkoutSet[]): Seed | undefined {
  const last = [...history].reverse().find((s) => isDone(s) && !s.isWarmup)
  return last && { weightKg: last.weightKg, reps: last.reps }
}

/** Finished workout: only completed sets are kept. Null if nothing was done. */
export function finalize(d: DraftWorkout, now: number): DraftWorkout | null {
  const sets = d.sets.filter(isDone)
  if (!sets.length) return null
  return { workout: { ...d.workout, endedAt: now }, sets }
}
