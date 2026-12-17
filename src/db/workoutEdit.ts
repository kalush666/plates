import { db, type PlatesDB } from './schema'

/** Edits to a logged workout. Game state is derived, so nothing else needs updating. */
export const renameWorkout = (id: string, name: string, d: PlatesDB = db) => d.workouts.update(id, { name: name.trim() || 'Workout' })

export const updateLoggedSet = (id: string, patch: { weightKg?: number; reps?: number }, d: PlatesDB = db) => d.sets.update(id, patch)

/** Removes a set; a workout left with no sets is removed too. Returns whether the workout is gone. */
export async function removeLoggedSet(setId: string, d: PlatesDB = db): Promise<boolean> {
  return d.transaction('rw', d.sets, d.workouts, async () => {
    const s = await d.sets.get(setId)
    if (!s) return false
    await d.sets.delete(setId)
    if ((await d.sets.where('workoutId').equals(s.workoutId).count()) === 0) { await d.workouts.delete(s.workoutId); return true }
    return false
  })
}
