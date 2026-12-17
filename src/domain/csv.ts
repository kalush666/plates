import { fromDisplay } from './units'

export class CsvError extends Error {}

/** RFC 4180: quoted fields, doubled quotes, commas and newlines inside quotes, CRLF, BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], field = '', quoted = false
  const src = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { field += '"'; i++ }
      else if (c === '"') quoted = false
      else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') { row.push(field); field = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field); field = ''
      if (row.some((f) => f !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f !== '')) rows.push(row)
  return rows
}

export interface ParsedSet { exerciseName: string; weightKg: number; reps: number; isWarmup: boolean; rpe?: number; setType?: 'drop' | 'failure'; note?: string }
export interface ParsedWorkout {
  id: string
  name: string
  startedAt: number
  endedAt: number
  notes: string
  source: 'strong' | 'hevy'
  sets: ParsedSet[]
}
export interface ParseResult { format: 'strong' | 'hevy'; workouts: ParsedWorkout[]; skippedRows: number }
export type Unit = 'kg' | 'lb'

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** "2024-03-05 18:30:12", ISO, or Hevy's "5 Mar 2024, 18:30". No zone means local time. NaN if unreadable. */
export function parseDate(s: string): number {
  const t = s.trim()
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(t)) return Date.parse(t)
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(t)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0)).getTime()
  m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4}),? (\d{1,2}):(\d{2})/.exec(t)
  const mon = m ? MONTHS.indexOf(m[2].toLowerCase()) : -1
  if (m && mon >= 0) return new Date(+m[3], mon, +m[1], +m[4], +m[5]).getTime()
  return NaN
}

/** "1h 5m", "45m", "1h", "1h 5m 30s", "1:05:00", "65:00" or plain seconds. Seconds, or undefined. */
export function parseDuration(s: string): number | undefined {
  const t = s.trim().toLowerCase()
  if (!t) return undefined
  if (/^\d+$/.test(t)) return +t
  const clock = /^(?:(\d+):)?(\d{1,3}):(\d{2})$/.exec(t)
  if (clock) return +(clock[1] ?? 0) * 3600 + +clock[2] * 60 + +clock[3]
  const h = /(\d+)\s*h/.exec(t), m = /(\d+)\s*m(?!s)/.exec(t), sec = /(\d+)\s*s/.exec(t)
  if (!h && !m && !sec) return undefined
  return +(h?.[1] ?? 0) * 3600 + +(m?.[1] ?? 0) * 60 + +(sec?.[1] ?? 0)
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const num = (s: string | undefined) => (s === undefined || s.trim() === '' ? NaN : Number(s.replace(',', '.')))
const kg = (v: number, unit: Unit) => Math.round((unit === 'kg' ? v : fromDisplay(v, 'lb')) * 100) / 100

/** Columns by header name, so order and extra columns do not matter. */
function columns(header: string[]) {
  const idx = new Map(header.map((h, i) => [h.trim().toLowerCase(), i]))
  return (row: string[], ...names: string[]): string | undefined => {
    for (const n of names) { const i = idx.get(n); if (i !== undefined) return row[i] }
    return undefined
  }
}

interface Flat { key: string; name: string; startedAt: number; endedAt?: number; durationSec?: number; notes: string; set?: ParsedSet }

function group(rows: Flat[], source: ParseResult['format']): ParsedWorkout[] {
  const out = new Map<string, ParsedWorkout>()
  for (const r of rows) {
    let w = out.get(r.key)
    if (!w) {
      const endedAt = r.endedAt ?? r.startedAt + (r.durationSec ?? 0) * 1000
      w = { id: `imp-${source}-${r.startedAt}-${slug(r.name)}`, name: r.name || 'Workout', startedAt: r.startedAt, endedAt, notes: r.notes, source, sets: [] }
      out.set(r.key, w)
    }
    if (!w.notes) w.notes = r.notes // notes may be missing on the first row
    if (r.set) w.sets.push(r.set)
  }
  return [...out.values()].sort((a, b) => a.startedAt - b.startedAt)
}

/**
 * Strong and Hevy exports, detected by header names. `unit` is the weight unit used in a Strong
 * file (the file does not say); Hevy files name theirs in the header. Rows that cannot be read
 * (bad date, no reps such as cardio) are skipped and counted.
 */
export function parseWorkoutCsv(text: string, unit: Unit = 'kg'): ParseResult {
  const rows = parseCsv(text)
  if (rows.length < 2) throw new CsvError('The file has no workout rows.')
  const header = rows[0].map((h) => h.trim().toLowerCase())
  const get = columns(rows[0])
  const hevy = header.includes('exercise_title') && header.includes('start_time')
  const strong = header.includes('exercise name') && header.includes('date') && header.includes('reps')
  if (!hevy && !strong) throw new CsvError('This does not look like a Strong or Hevy export.')

  let skippedRows = 0
  const flat: Flat[] = []
  for (const row of rows.slice(1)) {
    const exerciseName = (get(row, hevy ? 'exercise_title' : 'exercise name') ?? '').trim()
    const startedAt = parseDate(get(row, hevy ? 'start_time' : 'date') ?? '')
    const reps = num(get(row, 'reps'))
    if (Number.isNaN(startedAt) || !exerciseName || !(reps > 0)) { skippedRows++; continue }

    let weight: number, warm: boolean, kindMark = '', fileUnit = unit
    if (hevy) {
      const lbHeader = header.includes('weight_lbs') || header.includes('weight_lb')
      if (lbHeader) fileUnit = 'lb'; else fileUnit = 'kg'
      weight = num(get(row, 'weight_kg', 'weight_lbs', 'weight_lb'))
      const t = (get(row, 'set_type') ?? '').trim().toLowerCase()
      warm = t === 'warmup'
      kindMark = t === 'dropset' ? 'D' : t === 'failure' ? 'F' : ''
    } else {
      const wHeader = header.find((h) => h.startsWith('weight')) ?? ''
      if (/\bkg\b/.test(wHeader)) fileUnit = 'kg'; else if (/\blbs?\b/.test(wHeader)) fileUnit = 'lb'
      weight = num(get(row, wHeader))
      const o = (get(row, 'set order') ?? '').trim().toUpperCase()
      warm = o === 'W'
      kindMark = o === 'D' || o === 'F' ? o : ''
    }
    const rpe = num(get(row, 'rpe'))
    const setNote = hevy ? '' : (get(row, 'notes') ?? '').trim()
    const name = ((hevy ? get(row, 'title') : get(row, 'workout name')) ?? '').trim()
    const endedAt = hevy ? parseDate(get(row, 'end_time') ?? '') : NaN
    flat.push({
      key: `${get(row, hevy ? 'start_time' : 'date')}|${name}`, name, startedAt,
      endedAt: Number.isNaN(endedAt) ? undefined : endedAt,
      durationSec: hevy ? undefined : parseDuration(get(row, 'duration') ?? ''),
      notes: ((hevy ? get(row, 'description') : get(row, 'workout notes')) ?? '').trim(),
      set: { exerciseName, weightKg: Number.isNaN(weight) ? 0 : kg(Math.abs(weight), fileUnit), reps, isWarmup: warm, ...(rpe > 0 ? { rpe } : {}), ...(kindMark ? { setType: kindMark === 'D' ? 'drop' as const : 'failure' as const } : {}), ...(setNote ? { note: setNote } : {}) },
    })
  }
  if (!flat.length) throw new CsvError('No readable sets found in this file.')
  const format = hevy ? 'hevy' : 'strong'
  return { format, workouts: group(flat, format), skippedRows }
}
