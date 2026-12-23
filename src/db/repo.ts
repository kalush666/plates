import { seedFromHistory, type DraftWorkout, type Seed } from '../domain/logger'
import type { Workout, WorkoutSet } from '../domain/types'
import { db, type PlatesDB } from './schema'

export const getDraft = (d: PlatesDB = db) => d.draft.get('current')
export const saveDraft = (draft: DraftWorkout, d: PlatesDB = db) => d.draft.put({ ...draft, id: 'current' })
/** Event the App listens to: a start was tapped while a workout is minimized, so bring it back. */
export const RESUME_EVENT = 'plates:resume-workout'
/** Start a new draft only if none is running. A running (minimized) workout is never overwritten: it is reopened instead. */
export async function beginDraft(draft: DraftWorkout, d: PlatesDB = db): Promise<boolean> {
  if (await d.draft.get('current')) {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(RESUME_EVENT))
    return false
  }
  await saveDraft(draft, d)
  return true
}
export const clearDraft = (d: PlatesDB = db) => d.draft.delete('current')

/** Write workout + sets and clear the draft atomically: all or nothing. */
export async function saveFinished(f: DraftWorkout, d: PlatesDB = db): Promise<void> {
  await d.transaction('rw', d.workouts, d.sets, d.draft, async () => {
    await d.workouts.put(f.workout)
    await d.sets.bulkPut(f.sets)
    await d.draft.delete('current')
  })
}

export interface Removed { workout: Workout; sets: WorkoutSet[] }

export async function deleteWorkout(id: string, d: PlatesDB = db): Promise<Removed | undefined> {
  return d.transaction('rw', d.workouts, d.sets, async () => {
    const workout = await d.workouts.get(id)
    if (!workout) return undefined
    const sets = await d.sets.where('workoutId').equals(id).toArray()
    await d.sets.where('workoutId').equals(id).delete()
    await d.workouts.delete(id)
    return { workout, sets }
  })
}

export const restoreWorkout = (r: Removed, d: PlatesDB = db) => saveFinished({ workout: r.workout, sets: r.sets }, d)

/** Numbers from this exercise's most recent finished session. */
export async function lastSeed(exerciseId: string, d: PlatesDB = db): Promise<Seed | undefined> {
  const recent = await d.sets.where('[exerciseId+completedAt]').between([exerciseId, 1], [exerciseId, Infinity]).reverse().limit(50).toArray()
  if (!recent.length) return undefined
  const lastWorkout = recent[0].workoutId
  return seedFromHistory(recent.filter((s) => s.workoutId === lastWorkout).reverse())
}

/** Working sets of the exercise's most recent finished session, in order (for the Previous column). */
export async function lastSets(exerciseId: string, d: PlatesDB = db): Promise<{ weightKg: number; reps: number }[]> {
  const recent = await d.sets.where('[exerciseId+completedAt]').between([exerciseId, 1], [exerciseId, Infinity]).reverse().limit(50).toArray()
  if (!recent.length) return []
  const lastWorkout = recent[0].workoutId
  return recent.filter((s) => s.workoutId === lastWorkout && !s.isWarmup).reverse().map((s) => ({ weightKg: s.weightKg, reps: s.reps }))
}

export const recentWorkouts = (n: number, d: PlatesDB = db) => d.workouts.orderBy('startedAt').reverse().limit(n).toArray()

/** Working sets of the exercise's last `n` finished sessions, most recent first (for suggestions). */
export async function recentSessions(exerciseId: string, n = 4, d: PlatesDB = db): Promise<{ weightKg: number; reps: number }[][]> {
  const recent = await d.sets.where('[exerciseId+completedAt]').between([exerciseId, 1], [exerciseId, Infinity]).reverse().limit(400).toArray()
  const order: string[] = []
  const by = new Map<string, { weightKg: number; reps: number }[]>()
  for (const s of recent) {
    if (!by.has(s.workoutId)) { if (order.length === n) break; order.push(s.workoutId); by.set(s.workoutId, []) }
    if (!s.isWarmup) by.get(s.workoutId)!.unshift({ weightKg: s.weightKg, reps: s.reps })
  }
  return order.map((id) => by.get(id)!).filter((x) => x.length)
}
