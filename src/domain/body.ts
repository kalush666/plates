import type { BodyEntry } from './types'
import type { Point } from './progress'
import { addDays, keyToTime } from './streak'

export type BodyField = 'weightKg' | 'waistCm' | 'chestCm' | 'hipsCm' | 'armCm' | 'thighCm'

export const BODY_FIELDS: { key: BodyField; label: string; min: number; max: number }[] = [
  { key: 'weightKg', label: 'Weight', min: 20, max: 400 },
  { key: 'waistCm', label: 'Waist', min: 20, max: 300 },
  { key: 'chestCm', label: 'Chest', min: 20, max: 300 },
  { key: 'hipsCm', label: 'Hips', min: 20, max: 300 },
  { key: 'armCm', label: 'Arm', min: 5, max: 100 },
  { key: 'thighCm', label: 'Thigh', min: 10, max: 150 },
]
export const MEASUREMENTS = BODY_FIELDS.filter((f) => f.key !== 'weightKg')

/** Drops fields that are missing or outside a believable range. Undefined when nothing is left. */
export function cleanEntry(e: BodyEntry): BodyEntry | undefined {
  const out: BodyEntry = { date: e.date }
  let any = false
  for (const f of BODY_FIELDS) {
    const v = e[f.key]
    if (typeof v === 'number' && Number.isFinite(v) && v >= f.min && v <= f.max) { out[f.key] = Math.round(v * 100) / 100; any = true }
  }
  return any ? out : undefined
}

/** Newest first. */
export const sortEntries = (entries: BodyEntry[]) => [...entries].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))

/** The newest entry that has a weight. This is what feeds `settings.bodyweightKg`. */
export function latestWeight(entries: BodyEntry[]): { date: string; weightKg: number } | undefined {
  for (const e of sortEntries(entries)) if (e.weightKg !== undefined) return { date: e.date, weightKg: e.weightKg }
  return undefined
}

/** One point per entry that has the field, oldest first, at local noon of its day. */
export function bodySeries(entries: BodyEntry[], field: BodyField): Point[] {
  return sortEntries(entries).reverse().flatMap((e) => (e[field] === undefined ? [] : [{ t: keyToTime(e.date), v: e[field]! }]))
}

/** Latest value and its change over the `days` before it (against the oldest entry inside that window). Undefined with fewer than 2 entries. */
export function recentChange(entries: BodyEntry[], field: BodyField, days: number): { latest: number; change: number } | undefined {
  const withField = sortEntries(entries).filter((e) => e[field] !== undefined)
  if (withField.length < 2) return undefined
  const latest = withField[0]
  const from = addDays(latest.date, -days)
  const base = [...withField].reverse().find((e) => e.date >= from && e !== latest)
  if (!base) return undefined
  return { latest: latest[field]!, change: Math.round((latest[field]! - base[field]!) * 100) / 100 }
}
