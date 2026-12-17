import { exerciseBlocks, exerciseOrder, isDone, setsFor, tidyGroups, type DraftWorkout, type Seed } from './logger'

/** Reorder, swap and notes for exercises inside a running workout. Pure: every function returns a new draft. */

export const MAX_EXERCISE_NOTE = 200

/** Renumbers `order` on every set so exercises follow `ids` and sets keep their order inside each exercise. */
function applyOrder(d: DraftWorkout, ids: string[]): DraftWorkout {
  const at = new Map(ids.map((e, i) => [e, i]))
  const sorted = [...d.sets].sort((a, b) => (at.get(a.exerciseId)! - at.get(b.exerciseId)!) || a.order - b.order)
  const next = new Map(sorted.map((s, i) => [s.id, i]))
  return { ...d, sets: d.sets.map((s) => ({ ...s, order: next.get(s.id)! })) }
}

export type Direction = 'up' | 'down'

/** An exercise in a superset or circuit moves with its whole block, so the group stays together. */
export function canMoveExercise(d: DraftWorkout, exerciseId: string, dir: Direction): boolean {
  const blocks = exerciseBlocks(d)
  const i = blocks.findIndex((b) => b.exerciseIds.includes(exerciseId))
  return i >= 0 && (dir === 'up' ? i > 0 : i < blocks.length - 1)
}

/** Moves the exercise (or its superset block) one place up or down. No-op at the ends. */
export function moveExercise(d: DraftWorkout, exerciseId: string, dir: Direction): DraftWorkout {
  if (!canMoveExercise(d, exerciseId, dir)) return d
  const blocks = exerciseBlocks(d).map((b) => b.exerciseIds)
  const i = blocks.findIndex((b) => b.includes(exerciseId))
  const j = dir === 'up' ? i - 1 : i + 1
  ;[blocks[i], blocks[j]] = [blocks[j], blocks[i]]
  return applyOrder(d, blocks.flat())
}

/** Swap needs at least one set that is not done yet, and a target that is not already in the workout. */
export function canSwapExercise(d: DraftWorkout, exerciseId: string, newId?: string): boolean {
  if (newId !== undefined && (newId === exerciseId || exerciseOrder(d).includes(newId))) return false
  return setsFor(d, exerciseId).some((s) => !isDone(s))
}

/**
 * Replaces the not-done sets of an exercise with sets of another one. Done sets stay under the original exercise,
 * so history, records and XP keep their exercise ids. The moved sets keep their group (a superset stays intact), their
 * type and place, and are pre-filled from `seeds` (the new exercise's last session, working sets in order; none means 0 kg).
 */
export function swapExercise(d: DraftWorkout, exerciseId: string, newId: string, seeds: Seed[] = []): DraftWorkout {
  if (!canSwapExercise(d, exerciseId, newId)) return d
  let slot = 0
  const slots = new Map<string, number>()
  for (const s of setsFor(d, exerciseId)) slots.set(s.id, s.isWarmup ? 0 : slot++)
  const sets = d.sets.map((s) => {
    if (s.exerciseId !== exerciseId || isDone(s)) return s
    const seed = seeds[slots.get(s.id) ?? 0] ?? seeds.at(-1)
    return { ...s, exerciseId: newId, weightKg: seed?.weightKg ?? 0, reps: seed?.reps ?? s.reps }
  })
  const oldStays = sets.some((s) => s.exerciseId === exerciseId)
  const ids = exerciseOrder(d).flatMap((e) => (e !== exerciseId ? [e] : oldStays ? [e, newId] : [newId]))
  let next = applyOrder({ ...d, sets }, ids)
  const t = d.targets?.[exerciseId]
  if (t) {
    const { [exerciseId]: _old, ...others } = d.targets!
    next = { ...next, targets: { ...(oldStays ? d.targets : others), [newId]: t } }
  }
  if (!oldStays && d.workout.exerciseNotes?.[exerciseId]) {
    const { [exerciseId]: _n, ...rest } = d.workout.exerciseNotes
    next = { ...next, workout: { ...next.workout, exerciseNotes: rest } }
    if (!Object.keys(rest).length) { const { exerciseNotes: _e, ...w } = next.workout; next = { ...next, workout: w } }
  }
  return tidyGroups(next)
}

export const exerciseNote = (d: { workout: { exerciseNotes?: Record<string, string> } }, exerciseId: string): string => d.workout.exerciseNotes?.[exerciseId] ?? ''

/** Sets the note of one exercise (capped, spaces kept while typing). A blank note removes it; no notes left removes the field. */
export function setExerciseNote(d: DraftWorkout, exerciseId: string, note: string): DraftWorkout {
  const { [exerciseId]: _, ...others } = d.workout.exerciseNotes ?? {}
  const notes = note.trim() ? { ...others, [exerciseId]: note.slice(0, MAX_EXERCISE_NOTE) } : others
  const { exerciseNotes: __, ...w } = d.workout
  return { ...d, workout: Object.keys(notes).length ? { ...w, exerciseNotes: notes } : w }
}
