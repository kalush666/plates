import { SEED_EXERCISES } from '../domain/seedExercises'
import { db, type PlatesDB } from './schema'

/**
 * Adds any seeded exercise that is missing. Existing rows are never touched, so custom
 * exercises and any aliases added later by import matching survive app updates, and new
 * seeds shipped in a later release appear automatically.
 */
export async function ensureSeed(d: PlatesDB = db): Promise<void> {
  const have = new Set(await d.exercises.toCollection().primaryKeys())
  const missing = SEED_EXERCISES.filter((e) => !have.has(e.id))
  if (missing.length) await d.exercises.bulkAdd(missing)
}

export async function createCustomExercise(
  e: { name: string; muscleGroups: string[]; equipment: string; kind: 'weighted' | 'bodyweight' | 'assisted' },
  d: PlatesDB = db,
): Promise<string> {
  const id = `custom-${crypto.randomUUID()}`
  await d.exercises.add({ ...e, name: e.name.trim(), id, isCustom: true, aliases: [] })
  return id
}
