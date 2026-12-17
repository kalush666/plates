import { db, type PlatesDB } from './schema'

/** Sets the exercise's own rest time (seconds), or clears it with undefined so the Settings default applies. */
export async function setExerciseRest(exerciseId: string, sec: number | undefined, d: PlatesDB = db): Promise<void> {
  await d.transaction('rw', d.exercises, async () => {
    const e = await d.exercises.get(exerciseId)
    if (!e) return
    const { restSec: _old, ...rest } = e
    await d.exercises.put(sec === undefined ? rest : { ...rest, restSec: sec })
  })
}
