import type { Exercise } from '../domain/types'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { db, type PlatesDB } from './schema'

interface Row { id: string; name: string; muscleGroups: string[]; equipment: string; kind: Exercise['kind']; category?: string; steps?: string[] }
interface ImageInfo { source?: 'fed' | 'wger'; file: string; author: string; license: string; url: string }

/**
 * Adds the bundled exercise library (about 860 more exercises) and attaches thumbnails.
 * Loaded on demand so the data is its own chunk. Existing rows are never overwritten, except that a
 * missing `image` is filled in. Safe to run on every launch.
 */
export async function ensureLibrary(d: PlatesDB = db): Promise<void> {
  const [{ default: rows }, { default: images }] = await Promise.all([
    import('../data/exerciseDb.json') as Promise<{ default: Row[] }>,
    import('../data/exerciseImages.json') as Promise<{ default: Record<string, ImageInfo> }>,
  ])
  const have = new Set(await d.exercises.toCollection().primaryKeys())
  const missing = rows.filter((r) => !have.has(r.id))
  if (missing.length) {
    await d.exercises.bulkAdd(missing.map((r) => ({ ...r, isCustom: false, aliases: [] })))
  }
  const ids = Object.keys(images)
  const current = await d.exercises.bulkGet(ids)
  const fill = ids.filter((_, i) => current[i] && !current[i]!.image)
  // One transaction instead of hundreds, so first launch does not hold the database for long.
  if (fill.length) await d.exercises.bulkUpdate(fill.map((id) => ({ key: id, changes: { image: images[id].file } })))
}

export interface Credit { exerciseId: string; name: string; author: string; license: string; url: string }

/** Who made each wger photo and under which licence, for the Credits screen. free-exercise-db photos are credited as one line. */
export async function photoCredits(d: PlatesDB = db): Promise<Credit[]> {
  const { default: images } = (await import('../data/exerciseImages.json')) as { default: Record<string, ImageInfo> }
  const entries = Object.entries(images).filter(([, i]) => i.source !== 'fed')
  const rows = await d.exercises.bulkGet(entries.map(([id]) => id))
  return entries
    .map(([id, i], k) => ({ exerciseId: id, name: rows[k]?.name ?? id, author: i.author, license: i.license, url: i.url }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Every exercise the app ships (hand-written seeds and the library, with thumbnails), as a fresh install would have them. */
export async function bundledExercises(): Promise<Exercise[]> {
  const [{ default: rows }, { default: images }] = await Promise.all([
    import('../data/exerciseDb.json') as Promise<{ default: Row[] }>,
    import('../data/exerciseImages.json') as Promise<{ default: Record<string, ImageInfo> }>,
  ])
  const byId = new Map<string, Exercise>()
  for (const r of rows) byId.set(r.id, { ...r, isCustom: false, aliases: [] })
  for (const e of SEED_EXERCISES) byId.set(e.id, e)
  return [...byId.values()].map((e) => (images[e.id] && !e.image ? { ...e, image: images[e.id].file } : e))
}
