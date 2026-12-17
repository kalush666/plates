import type { BodyEntry, Exercise, Plan, RestDay, Settings, Template, Unlock, Workout, WorkoutSet } from './types'
import { setNoteText, setTypeOf, strongOrderMark } from './setTypes'
import { toDisplay } from './units'

/**
 * 3: exercises may carry `restSec`; settings may carry `showRpe` and `plateKit`. 4: sets may carry `setType`, `note`, `tags`.
 * 5: sets and routine entries may carry `groupId` (supersets). 6: optional `body` log.
 * 7: slim files: `exercises` holds only custom exercises (and bundled ones the app cannot rebuild); the bundled library is
 * re-added on restore and `exerciseTweaks` carries what the user changed on it. Older files (full exercise list) still restore.
 * 8: workouts may carry `exerciseNotes` (a note per exercise id). Older files restore without them.
 */
export const BACKUP_VERSION = 8
export class BackupError extends Error {}

/** What the user changed on a bundled exercise (its own rest time, extra aliases). Everything else comes from the app. */
export interface ExerciseTweak { id: string; restSec?: number; aliases?: string[] }

export interface BackupData {
  exercises: Exercise[]
  workouts: Workout[]
  sets: WorkoutSet[]
  templates: Template[]
  unlocks: Unlock[]
  settings?: Settings
  /** Added in backup version 2. */
  restDays?: RestDay[]
  plans?: Plan[]
  /** Added in backup version 6. */
  body?: BodyEntry[]
  /** Added in backup version 7. */
  exerciseTweaks?: ExerciseTweak[]
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
const sameFields = (e: Exercise, b: Exercise) =>
  e.name === b.name && e.equipment === b.equipment && e.kind === b.kind && e.category === b.category && sameList(e.muscleGroups, b.muscleGroups)

/**
 * Slim form for the file: custom exercises in full, bundled ones (`bundled`, what the app ships) only as tweaks.
 * A non-custom exercise the app no longer ships, or one whose core fields differ, stays in full so no history loses its name.
 */
export function slimBackup(data: BackupData, bundled: Exercise[]): BackupData {
  const lib = new Map(bundled.map((b) => [b.id, b]))
  const exercises: Exercise[] = []
  const exerciseTweaks: ExerciseTweak[] = []
  for (const e of data.exercises) {
    const b = e.isCustom ? undefined : lib.get(e.id)
    if (!b || !sameFields(e, b)) { exercises.push(e); continue }
    const tweak: ExerciseTweak = { id: e.id }
    if (e.restSec !== undefined && e.restSec !== b.restSec) tweak.restSec = e.restSec
    if (!sameList(e.aliases, b.aliases)) tweak.aliases = e.aliases
    if (tweak.restSec !== undefined || tweak.aliases) exerciseTweaks.push(tweak)
  }
  return { ...data, exercises, exerciseTweaks }
}

export function encodeBackup(data: BackupData, now: number): string {
  return JSON.stringify({ app: 'plates', version: BACKUP_VERSION, exportedAt: now, ...data })
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown) => typeof v === 'string'
const nbr = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
const KINDS = ['weighted', 'bodyweight', 'assisted']
const BODY_KEYS = ['weightKg', 'waistCm', 'chestCm', 'hipsCm', 'armCm', 'thighCm']
const SET_TYPE_IDS = ['normal', 'warmup', 'drop', 'failure']

function list(o: Record<string, unknown>, key: string, ok: (r: Record<string, unknown>) => boolean): void {
  const v = o[key]
  if (!Array.isArray(v) || !v.every((r) => isObj(r) && ok(r))) throw new BackupError(`The backup is damaged (${key}).`)
}

/** Parses and validates a backup file. Throws BackupError with a message fit to show the user. */
export function decodeBackup(text: string): BackupData {
  let o: unknown
  try { o = JSON.parse(text) } catch { throw new BackupError('That file is not a Plates backup.') }
  if (!isObj(o) || o.app !== 'plates' || !Number.isInteger(o.version)) throw new BackupError('That file is not a Plates backup.')
  if ((o.version as number) > BACKUP_VERSION) throw new BackupError('This backup was made by a newer version of Plates. Update the app first.')
  if ((o.version as number) < 1) throw new BackupError('That file is not a Plates backup.')

  list(o, 'exercises', (e) => str(e.id) && str(e.name) && KINDS.includes(e.kind as string) && Array.isArray(e.muscleGroups) && Array.isArray(e.aliases) && (e.restSec === undefined || nbr(e.restSec)))
  if (o.exerciseTweaks !== undefined) list(o, 'exerciseTweaks', (t) => str(t.id) && (t.restSec === undefined || nbr(t.restSec)) && (t.aliases === undefined || (Array.isArray(t.aliases) && t.aliases.every(str))))
  list(o, 'workouts', (w) => str(w.id) && nbr(w.startedAt) && nbr(w.endedAt) && str(w.name) && (w.exerciseNotes === undefined || (isObj(w.exerciseNotes) && Object.values(w.exerciseNotes).every(str))))
  list(o, 'sets', (s) => str(s.id) && str(s.workoutId) && str(s.exerciseId) && nbr(s.weightKg) && nbr(s.reps) && typeof s.isWarmup === 'boolean' && nbr(s.completedAt) && nbr(s.order) && (s.setType === undefined || SET_TYPE_IDS.includes(s.setType as string)) && (s.note === undefined || str(s.note)) && (s.tags === undefined || (Array.isArray(s.tags) && s.tags.every(str))) && (s.groupId === undefined || str(s.groupId)))
  list(o, 'templates', (t) => str(t.id) && Array.isArray(t.exercises) && t.exercises.every((e) => isObj(e) && (e.groupId === undefined || str(e.groupId))))
  list(o, 'unlocks', (u) => str(u.achievementId) && nbr(u.unlockedAt))
  if (o.settings !== undefined && !(isObj(o.settings) && ['kg', 'lb'].includes(o.settings.unit as string) && nbr(o.settings.weeklyGoal) && nbr(o.settings.restDefaultSec))) {
    throw new BackupError('The backup is damaged (settings).')
  }
  for (const key of ['restDays', 'plans']) if (o[key] !== undefined) list(o, key, (r) => str(r.date))
  if (o.body !== undefined) list(o, 'body', (r) => str(r.date) && BODY_KEYS.every((k) => r[k] === undefined || nbr(r[k])))
  const wIds = new Set((o.workouts as Workout[]).map((w) => w.id))
  if (!(o.sets as WorkoutSet[]).every((s) => wIds.has(s.workoutId))) throw new BackupError('The backup is damaged (sets without a workout).')

  const { exercises, workouts, sets, templates, unlocks, settings, restDays, plans, body, exerciseTweaks } = o as unknown as BackupData
  // Files from before set types: derive the type from the warm-up flag, so every set has one.
  const filled = (o.version as number) < 4 ? sets.map((s) => (s.setType ? s : { ...s, setType: s.isWarmup ? 'warmup' as const : 'normal' as const })) : sets
  return { exercises, workouts, sets: filled, templates, unlocks, ...(settings ? { settings } : {}), ...(restDays ? { restDays } : {}), ...(plans ? { plans } : {}), ...(body ? { body } : {}), ...(exerciseTweaks ? { exerciseTweaks } : {}) }
}

// --- Strong-format CSV export -------------------------------------------------------------------

const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
const p2 = (n: number) => String(n).padStart(2, '0')
const stamp = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
}
const duration = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000))
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`
}

export const STRONG_HEADER = ['Date', 'Workout Name', 'Duration', 'Exercise Name', 'Set Order', 'Weight', 'Reps', 'Distance', 'Seconds', 'Notes', 'Workout Notes', 'RPE']

/** Strong's column layout, weights in `unit`. Warm-ups are "W", drop sets "D", failure sets "F"; other sets are numbered per exercise. Set notes and tags go in Notes, with the exercise's note on its first row. */
export function toStrongCsv(workouts: Workout[], sets: WorkoutSet[], exercises: Pick<Exercise, 'id' | 'name'>[], unit: 'kg' | 'lb'): string {
  const names = new Map(exercises.map((e) => [e.id, e.name]))
  const lines = [STRONG_HEADER.join(',')]
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    const mine = sets.filter((s) => s.workoutId === w.id).sort((a, b) => a.order - b.order)
    const count = new Map<string, number>()
    const noted = new Set<string>()
    for (const s of mine) {
      const mark = strongOrderMark(setTypeOf(s))
      // Only normal sets are numbered; D/F/W sets do not take a number.
      const n = mark ?? (count.set(s.exerciseId, (count.get(s.exerciseId) ?? 0) + 1), count.get(s.exerciseId)!)
      // The exercise note rides in the Notes column of the exercise's first row, before the set note.
      const exNote = noted.has(s.exerciseId) ? '' : (w.exerciseNotes?.[s.exerciseId] ?? '')
      noted.add(s.exerciseId)
      lines.push([
        stamp(w.startedAt), w.name, duration(w.endedAt - w.startedAt), names.get(s.exerciseId) ?? 'Exercise', n,
        toDisplay(s.weightKg, unit), s.reps, 0, 0, [exNote, setNoteText(s)].filter(Boolean).join(' · '), w.notes, s.rpe ?? '',
      ].map(cell).join(','))
    }
  }
  return lines.join('\n') + '\n'
}
