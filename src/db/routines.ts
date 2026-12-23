import { draftFromRoutine, routineFromSets, routinesFromWorkouts, type Routine } from '../domain/routines'
import { beginDraft, lastSeed, lastSets } from './repo'
import { db, type PlatesDB } from './schema'

export const listRoutines = (d: PlatesDB = db) => d.templates.toArray().then((r) => r.sort((a, b) => a.name.localeCompare(b.name)))
export const getRoutine = (id: string, d: PlatesDB = db) => d.templates.get(id)
export const saveRoutine = (r: Routine, d: PlatesDB = db) => d.templates.put(r)
export const deleteRoutine = (id: string, d: PlatesDB = db) => d.templates.delete(id)

export async function duplicateRoutine(id: string, d: PlatesDB = db): Promise<string | undefined> {
  const r = await d.templates.get(id)
  if (!r) return undefined
  const copy = { ...r, id: crypto.randomUUID(), name: `${r.name} copy` }
  await d.templates.put(copy)
  return copy.id
}

/** Turn a logged workout into a routine (name kept; sets, reps and order taken from it). */
export async function saveWorkoutAsRoutine(workoutId: string, d: PlatesDB = db): Promise<string | undefined> {
  const w = await d.workouts.get(workoutId)
  if (!w) return undefined
  const r = routineFromSets(crypto.randomUUID(), w.name, await d.sets.where('workoutId').equals(workoutId).toArray())
  if (!r.exercises.length) return undefined
  await d.templates.put(r)
  return r.id
}

/** One routine per distinct imported workout name not already a routine. Returns how many were made. */
export async function createRoutinesFromWorkouts(workoutIds: string[], d: PlatesDB = db): Promise<number> {
  return d.transaction('rw', d.templates, d.workouts, d.sets, async () => {
    const workouts = (await d.workouts.bulkGet(workoutIds)).filter((w): w is NonNullable<typeof w> => !!w)
    const sets = (await Promise.all(workouts.map((w) => d.sets.where('workoutId').equals(w.id).toArray()))).flat()
    const existing = (await d.templates.toArray()).map((r) => r.name)
    const made = routinesFromWorkouts(workouts, sets, existing, () => crypto.randomUUID())
    await d.templates.bulkPut(made)
    return made.length
  })
}

/** Start a workout from the routine (a running one is reopened, never replaced). Weights come from each exercise's last session. */
export async function startRoutine(id: string, d: PlatesDB = db): Promise<boolean> {
  const r = await d.templates.get(id)
  if (!r) return false
  const seeds = new Map<string, { weightKg: number; reps: number }>()
  const perSet = new Map<string, { weightKg: number; reps: number }[]>()
  for (const e of r.exercises) {
    const s = await lastSeed(e.exerciseId, d)
    if (s) seeds.set(e.exerciseId, s)
    perSet.set(e.exerciseId, await lastSets(e.exerciseId, d))
  }
  return beginDraft(draftFromRoutine(r, crypto.randomUUID(), Date.now(), () => crypto.randomUUID(), seeds, perSet), d)
}
