import type { SetType, Workout, WorkoutSet } from './types'

/** In-progress workout. Sets with completedAt === 0 are not done yet. */
export interface DraftWorkout {
  workout: Workout
  sets: WorkoutSet[]
  /** Rest timer end, epoch ms. An end timestamp, never a countdown, so it survives reloads and backgrounding. */
  restEndsAt?: number
  /** Rep target per exercise when the workout was started from a routine (`min` only for a range such as 8-12). */
  targets?: Record<string, { min?: number; max: number }>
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
    ...(prev?.groupId ? { groupId: prev.groupId } : {}),
  }
  return { ...d, sets: [...d.sets, set] }
}

export function updateSet(d: DraftWorkout, setId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps' | 'rpe' | 'isWarmup'>>): DraftWorkout {
  return { ...d, sets: d.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }
}

/** Applies weight and/or reps to this exercise's sets that are not done yet. Used only from an explicit tap on a suggestion. */
export function patchOpenSets(d: DraftWorkout, exerciseId: string, patch: Partial<Pick<WorkoutSet, 'weightKg' | 'reps'>>): DraftWorkout {
  return { ...d, sets: d.sets.map((s) => (s.exerciseId === exerciseId && !isDone(s) ? { ...s, ...patch } : s)) }
}

/** Set type. Warm-up sets `isWarmup` (no XP); drop and failure keep it false and are stored as `setType`. */
export function setSetType(d: DraftWorkout, setId: string, type: SetType): DraftWorkout {
  return {
    ...d,
    sets: d.sets.map((s) => {
      if (s.id !== setId) return s
      const { setType: _, ...rest } = s
      return { ...rest, isWarmup: type === 'warmup', setType: type }
    }),
  }
}

const MAX_NOTE = 200

/** Per-set note, trimmed of nothing while typing (so spaces survive) but capped. An empty note is removed. */
export function setSetNote(d: DraftWorkout, setId: string, note: string): DraftWorkout {
  return {
    ...d,
    sets: d.sets.map((s) => {
      if (s.id !== setId) return s
      const { note: _, ...rest } = s
      return note.trim() ? { ...rest, note: note.slice(0, MAX_NOTE) } : rest
    }),
  }
}

/** Adds the tag, or removes it when the set already has it. No tags left removes the field. */
export function toggleSetTag(d: DraftWorkout, setId: string, tag: string): DraftWorkout {
  return {
    ...d,
    sets: d.sets.map((s) => {
      if (s.id !== setId) return s
      const { tags: cur, ...rest } = s
      const next = cur?.includes(tag) ? cur.filter((t) => t !== tag) : [...(cur ?? []), tag]
      return next.length ? { ...rest, tags: next } : rest
    }),
  }
}

/** RPE (rate of perceived exertion) 1 to 10 in half steps. Passing undefined, or the value already set, clears it. */
export function setRpe(d: DraftWorkout, setId: string, rpe: number | undefined): DraftWorkout {
  const ok = rpe !== undefined && rpe >= 1 && rpe <= 10
  return {
    ...d,
    sets: d.sets.map((s) => {
      if (s.id !== setId) return s
      const { rpe: cur, ...rest } = s
      return ok && cur !== rpe ? { ...rest, rpe } : rest
    }),
  }
}

/** Tapping Done again un-does it. */
export function toggleDone(d: DraftWorkout, setId: string, now: number): DraftWorkout {
  return { ...d, sets: d.sets.map((s) => (s.id === setId ? { ...s, completedAt: isDone(s) ? 0 : now } : s)) }
}

export function removeSet(d: DraftWorkout, setId: string): DraftWorkout {
  return tidyGroups({ ...d, sets: d.sets.filter((s) => s.id !== setId) })
}

// --- Supersets and circuits ----------------------------------------------------------------------

/** Exercise ids that sit alone in their group (a run of one), given the order and each one's group id. */
export function loneGrouped(order: string[], groupOf: (id: string) => string | undefined): Set<string> {
  const out = new Set<string>()
  for (let i = 0; i < order.length; i++) {
    const g = groupOf(order[i])
    if (g === undefined) continue
    const run = (j: number) => j >= 0 && j < order.length && groupOf(order[j]) === g
    if (!run(i - 1) && !run(i + 1)) out.add(order[i])
  }
  return out
}

export const groupOfExercise = (d: DraftWorkout, exerciseId: string): string | undefined => d.sets.find((s) => s.exerciseId === exerciseId)?.groupId

/** Drops group ids that no longer link two or more neighbouring exercises (after a removal or an unlink). */
export function tidyGroups(d: DraftWorkout): DraftWorkout {
  if (!d.sets.some((s) => s.groupId)) return d
  const alone = loneGrouped(exerciseOrder(d), (id) => groupOfExercise(d, id))
  if (!alone.size) return d
  return { ...d, sets: d.sets.map((s) => { if (!alone.has(s.exerciseId)) return s; const { groupId: _, ...rest } = s; return rest }) }
}

/**
 * Links an exercise with the one right after it (in workout order) into a superset, or a circuit when it
 * joins a group that already has two or more. `groupId` is only used when neither already has a group.
 */
export function linkWithNext(d: DraftWorkout, exerciseId: string, groupId: string): DraftWorkout {
  const order = exerciseOrder(d)
  const next = order[order.indexOf(exerciseId) + 1]
  if (order.indexOf(exerciseId) < 0 || next === undefined) return d
  const mine = groupOfExercise(d, exerciseId), theirs = groupOfExercise(d, next)
  const g = mine ?? theirs ?? groupId
  const merged = new Set([exerciseId, next, ...order.filter((e) => { const x = groupOfExercise(d, e); return x !== undefined && (x === mine || x === theirs) })])
  return { ...d, sets: d.sets.map((s) => (merged.has(s.exerciseId) ? { ...s, groupId: g } : s)) }
}

/** Takes one exercise out of its superset. A group left with one exercise dissolves. */
export function unlinkExercise(d: DraftWorkout, exerciseId: string): DraftWorkout {
  return tidyGroups({ ...d, sets: d.sets.map((s) => { if (s.exerciseId !== exerciseId) return s; const { groupId: _, ...rest } = s; return rest }) })
}

/** Splits a group between an exercise and the one above it: that exercise and the rest of the run get a new group (or none when alone). */
export function splitBefore(d: DraftWorkout, exerciseId: string, groupId: string): DraftWorkout {
  const g = groupOfExercise(d, exerciseId)
  if (g === undefined) return d
  const order = exerciseOrder(d)
  const tail = new Set<string>()
  for (let i = order.indexOf(exerciseId); i < order.length && groupOfExercise(d, order[i]) === g; i++) tail.add(order[i])
  return tidyGroups({ ...d, sets: d.sets.map((s) => (tail.has(s.exerciseId) ? { ...s, groupId } : s)) })
}

/** Exercises in workout order, with neighbours of the same group in one block. */
export function exerciseBlocks(d: DraftWorkout): { groupId?: string; exerciseIds: string[] }[] {
  const out: { groupId?: string; exerciseIds: string[] }[] = []
  for (const id of exerciseOrder(d)) {
    const g = groupOfExercise(d, id), last = out.at(-1)
    if (g !== undefined && last?.groupId === g) last.exerciseIds.push(id)
    else out.push({ ...(g !== undefined ? { groupId: g } : {}), exerciseIds: [id] })
  }
  return out
}

/**
 * Rest starts after a set unless it is in the middle of a superset round: only when no later exercise of the
 * same group still has an unfinished set. Call with the draft after the set was marked done.
 */
export function restAfterSet(d: DraftWorkout, setId: string): boolean {
  const set = d.sets.find((s) => s.id === setId)
  const g = set && groupOfExercise(d, set.exerciseId)
  if (!set || g === undefined) return true
  const order = exerciseOrder(d)
  for (let i = order.indexOf(set.exerciseId) + 1; i < order.length && groupOfExercise(d, order[i]) === g; i++) {
    if (d.sets.some((s) => s.exerciseId === order[i] && !isDone(s))) return false
  }
  return true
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
    ...(s.groupId ? { groupId: s.groupId } : {}),
  }))
  return tidyGroups({ ...startDraft(id, name, now), sets })
}

/** Last working set of an exercise's most recent session, from sets sorted oldest to newest. */
export function seedFromHistory(history: WorkoutSet[]): Seed | undefined {
  const last = [...history].reverse().find((s) => isDone(s) && !s.isWarmup)
  return last && { weightKg: last.weightKg, reps: last.reps }
}

/** A workout started on an earlier day (logged afterwards) stamps its sets with that day, not the clock. */
export function doneTime(d: DraftWorkout, now: number): number {
  const s = new Date(d.workout.startedAt), n = new Date(now)
  const sameDay = s.getFullYear() === n.getFullYear() && s.getMonth() === n.getMonth() && s.getDate() === n.getDate()
  return sameDay || d.workout.startedAt > now ? now : d.workout.startedAt
}

/** Drops exercise notes of exercises that have no set left (a note never outlives its exercise). */
export function pruneNotes(w: Workout, sets: WorkoutSet[]): Workout {
  if (!w.exerciseNotes) return w
  const here = new Set(sets.map((s) => s.exerciseId))
  const kept = Object.entries(w.exerciseNotes).filter(([id, t]) => here.has(id) && t.trim())
  const { exerciseNotes: _, ...rest } = w
  return kept.length ? { ...rest, exerciseNotes: Object.fromEntries(kept) } : rest
}

/** Finished workout: only completed sets are kept. Null if nothing was done. */
export function finalize(d: DraftWorkout, now: number): DraftWorkout | null {
  const sets = d.sets.filter(isDone)
  if (!sets.length) return null
  return { workout: pruneNotes({ ...d.workout, endedAt: now }, sets), sets }
}

export const REST_ADJUST_SEC = 30

export function startRest(d: DraftWorkout, now: number, sec: number): DraftWorkout {
  return { ...d, restEndsAt: now + sec * 1000 }
}

/** +-30 s on a running timer. Going to zero or below ends the rest; no timer running is a no-op. */
export function adjustRest(d: DraftWorkout, deltaSec: number): DraftWorkout {
  if (d.restEndsAt === undefined) return d
  return { ...d, restEndsAt: d.restEndsAt + deltaSec * 1000 }
}

export function stopRest(d: DraftWorkout): DraftWorkout {
  const { restEndsAt: _, ...rest } = d
  return rest
}

/** Whole seconds left, rounded up so the display hits 0:00 only when the rest is over. Never negative. */
export function restRemainingSec(endsAt: number, now: number): number {
  return Math.max(0, Math.ceil((endsAt - now) / 1000))
}

export function formatClock(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
}

/** h:mm:ss for a workout clock. */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const p = (n: number) => String(n).padStart(2, '0')
  return `${Math.floor(s / 3600)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}
