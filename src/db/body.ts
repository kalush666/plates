import { cleanEntry, latestWeight, sortEntries } from '../domain/body'
import type { BodyEntry } from '../domain/types'
import { db, getSettings, type PlatesDB } from './schema'

export const listBody = (d: PlatesDB = db) => d.body.toArray().then(sortEntries)

/** Keeps `settings.bodyweightKg` equal to the newest logged weight (the log wins; with no weights logged the setting is left alone). */
async function syncBodyweight(d: PlatesDB) {
  const latest = latestWeight(await d.body.toArray())
  if (latest) await d.settings.put({ ...(await getSettings(d)), id: 'main', bodyweightKg: latest.weightKg })
}

/** Saves one day (replacing that day's entry). Returns false when the entry has no usable value. */
export async function saveBodyEntry(entry: BodyEntry, d: PlatesDB = db): Promise<boolean> {
  const clean = cleanEntry(entry)
  if (!clean) return false
  await d.transaction('rw', d.body, d.settings, async () => { await d.body.put(clean); await syncBodyweight(d) })
  return true
}

export async function deleteBodyEntry(date: string, d: PlatesDB = db): Promise<BodyEntry | undefined> {
  return d.transaction('rw', d.body, d.settings, async () => {
    const was = await d.body.get(date)
    await d.body.delete(date)
    await syncBodyweight(d)
    return was
  })
}
