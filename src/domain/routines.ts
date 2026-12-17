import { normalize } from './exercises'
import { loneGrouped, startDraft, type DraftWorkout, type Seed } from './logger'
import type { Exercise, Template, Workout, WorkoutSet } from './types'

export type Routine = Template
type Entry = Template['exercises'][number]

export const DEFAULT_TARGET_SETS = 3
export const DEFAULT_TARGET_REPS = 8
export const MAX_TARGET = 30

const clamp = (n: number) => Math.min(MAX_TARGET, Math.max(1, Math.round(n)))

export function newRoutine(id: string, name = 'New routine'): Routine {
  return { id, name, exercises: [] }
}

export const addExercise = (r: Routine, exerciseId: string): Routine =>
  r.exercises.some((e) => e.exerciseId === exerciseId)
    ? r
    : { ...r, exercises: [...r.exercises, { exerciseId, targetSets: DEFAULT_TARGET_SETS, targetReps: DEFAULT_TARGET_REPS }] }

/** Drops group ids that no longer join two or more neighbouring entries. */
function tidy(r: Routine): Routine {
  const g = new Map(r.exercises.map((e) => [e.exerciseId, e.groupId]))
  const alone = loneGrouped(r.exercises.map((e) => e.exerciseId), (id) => g.get(id))
  if (!alone.size) return r
  return { ...r, exercises: r.exercises.map((e) => { if (!alone.has(e.exerciseId)) return e; const { groupId: _, ...rest } = e; return rest }) }
}

export const removeExercise = (r: Routine, exerciseId: string): Routine =>
  tidy({ ...r, exercises: r.exercises.filter((e) => e.exerciseId !== exerciseId) })

/** Links an entry with the next one into a superset (or circuit); `groupId` is used when neither has a group yet. */
export function linkWithNext(r: Routine, exerciseId: string, groupId: string): Routine {
  const i = r.exercises.findIndex((e) => e.exerciseId === exerciseId)
  const a = r.exercises[i], b = r.exercises[i + 1]
  if (!a || !b) return r
  const g = a.groupId ?? b.groupId ?? groupId
  const old = new Set([a.groupId, b.groupId].filter(Boolean))
  return { ...r, exercises: r.exercises.map((e) => (e === a || e === b || (e.groupId && old.has(e.groupId)) ? { ...e, groupId: g } : e)) }
}

export function unlinkExercise(r: Routine, exerciseId: string): Routine {
  return tidy({ ...r, exercises: r.exercises.map((e) => { if (e.exerciseId !== exerciseId) return e; const { groupId: _, ...rest } = e; return rest }) })
}

export function moveExercise(r: Routine, exerciseId: string, delta: -1 | 1): Routine {
  const i = r.exercises.findIndex((e) => e.exerciseId === exerciseId)
  const j = i + delta
  if (i < 0 || j < 0 || j >= r.exercises.length) return r
  const list = [...r.exercises]
  ;[list[i], list[j]] = [list[j], list[i]]
  return tidy({ ...r, exercises: list })
}

/** A typed target replaces an imported range, so the old low end is dropped. */
const withoutMin = (e: Entry, drop: boolean): Entry => { if (!drop) return e; const { repsMin: _, ...rest } = e; return rest }

export const setTarget = (r: Routine, exerciseId: string, patch: Partial<Pick<Entry, 'targetSets' | 'targetReps'>>): Routine => ({
  ...r,
  exercises: r.exercises.map((e) => e.exerciseId === exerciseId
    ? { ...withoutMin(e, patch.targetReps !== undefined), targetSets: clamp(patch.targetSets ?? e.targetSets), targetReps: clamp(patch.targetReps ?? e.targetReps) }
    : e),
})

/** Muscle groups the routine trains, in order of first appearance. */
export function routineMuscles(r: Routine, exercises: Exercise[]): string[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  return [...new Set(r.exercises.flatMap((e) => byId.get(e.exerciseId)?.muscleGroups ?? []))]
}

/**
 * A pending workout from a routine: targetSets sets per exercise. Each set starts at the weight of the same set last
 * time (`perSet`, working sets in order), so the Previous column and the prefill agree; extra sets and exercises with no
 * per-set history use the last session's weight (`seeds`). The rep target is remembered for the hint and the header.
 */
export function draftFromRoutine(r: Routine, id: string, now: number, newId: () => string, seeds: Map<string, Seed>, perSet: Map<string, Seed[]> = new Map()): DraftWorkout {
  const sets: WorkoutSet[] = []
  const targets: NonNullable<DraftWorkout['targets']> = {}
  for (const e of r.exercises) {
    const seed = seeds.get(e.exerciseId)
    const before = perSet.get(e.exerciseId) ?? []
    targets[e.exerciseId] = { ...(e.repsMin !== undefined && e.repsMin < e.targetReps ? { min: e.repsMin } : {}), max: e.targetReps }
    for (let k = 0; k < e.targetSets; k++) {
      sets.push({
        id: newId(), workoutId: id, exerciseId: e.exerciseId, order: sets.length,
        weightKg: before[k]?.weightKg ?? seed?.weightKg ?? 0, reps: e.targetReps, isWarmup: false, completedAt: 0,
        ...(e.groupId ? { groupId: e.groupId } : {}),
      })
    }
  }
  return { ...startDraft(id, r.name, now), sets, targets }
}

const mode = (xs: number[]) => {
  const n = new Map<number, number>()
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1)
  return [...n.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]
}

/** Routine shaped like one logged workout: its exercises in order, working sets counted, most common rep count. */
export function routineFromSets(id: string, name: string, sets: WorkoutSet[]): Routine {
  const working = [...sets].filter((s) => !s.isWarmup).sort((a, b) => a.order - b.order)
  const order: string[] = []
  const by = new Map<string, WorkoutSet[]>()
  for (const s of working) {
    if (!by.has(s.exerciseId)) { by.set(s.exerciseId, []); order.push(s.exerciseId) }
    by.get(s.exerciseId)!.push(s)
  }
  return tidy({
    id, name: name.trim() || 'Workout',
    exercises: order.map((exerciseId) => {
      const ss = by.get(exerciseId)!
      const groupId = ss.find((s) => s.groupId)?.groupId
      return { exerciseId, targetSets: clamp(ss.length), targetReps: clamp(mode(ss.map((s) => s.reps))), ...(groupId ? { groupId } : {}) }
    }),
  })
}

/**
 * One routine per distinct workout name, from that name's most recent workout.
 * Names already used by `existingNames` are skipped; workouts with no working sets are ignored.
 */
export function routinesFromWorkouts(workouts: Workout[], sets: WorkoutSet[], existingNames: string[], newId: () => string): Routine[] {
  const taken = new Set(existingNames.map(normalize))
  const latest = new Map<string, Workout>()
  for (const w of workouts) {
    const key = normalize(w.name)
    if (!key || taken.has(key)) continue
    const cur = latest.get(key)
    if (!cur || w.startedAt > cur.startedAt) latest.set(key, w)
  }
  const out: Routine[] = []
  for (const w of [...latest.values()].sort((a, b) => a.name.localeCompare(b.name))) {
    const r = routineFromSets(newId(), w.name, sets.filter((s) => s.workoutId === w.id))
    if (r.exercises.length) out.push(r)
  }
  return out
}
