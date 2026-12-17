import { normalize, searchExercises } from './exercises'
import type { Routine } from './routines'
import { MAX_TARGET } from './routines'
import { REST_MAX_SEC } from './rest'
import type { Exercise } from './types'

/**
 * Plan file: a small JSON document the owner can hand to the app (You > Data > Import plan).
 *
 *   { "format": "plates-plan", "version": 1,
 *     "routines": [ { "name": "Day 1", "exercises": [
 *        { "name": "Bench press", "sets": 3, "repsMin": 5, "repsMax": 8, "restSec": 120, "superset": "a" } ] } ],
 *     "schedule": ["Day 1", null, ...] }          // 7 entries, Sunday first; routine names or null
 *
 * `repsMax` becomes the routine's single `targetReps`; `repsMin` is kept on the routine entry (optional field).
 * `restSec` (optional) sets the exercise's own rest time. `superset` (optional) is a label: neighbouring
 * entries of one routine with the same label become one superset group. Exercise names resolve against the
 * library by name or alias; unknown ones become custom exercises with an inferred muscle and equipment.
 */
export const PLAN_FORMAT = 'plates-plan'
export const PLAN_VERSION = 1

export interface PlanFileExercise { name: string; sets: number; repsMin?: number; repsMax: number; restSec?: number; superset?: string }
export interface PlanFile {
  format: typeof PLAN_FORMAT
  version: number
  routines: { name: string; exercises: PlanFileExercise[] }[]
  schedule: (string | null)[]
}

export class PlanFileError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi

/** Parses and validates plan-file text. Throws PlanFileError with a message fit for the screen. */
export function parsePlanFile(text: string): PlanFile {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new PlanFileError('This is not a JSON file.') }
  if (!isObj(raw) || raw.format !== PLAN_FORMAT) throw new PlanFileError('This is not a Plates plan file (format must be "plates-plan").')
  if (raw.version !== PLAN_VERSION) throw new PlanFileError(`Plan file version ${String(raw.version)} is not supported (expected ${PLAN_VERSION}).`)
  if (!Array.isArray(raw.routines) || raw.routines.length < 1 || raw.routines.length > 30) throw new PlanFileError('The plan needs 1 to 30 routines.')

  const names = new Set<string>()
  const routines = raw.routines.map((r, i) => {
    if (!isObj(r) || typeof r.name !== 'string' || !normalize(r.name) || r.name.trim().length > 60) throw new PlanFileError(`Routine ${i + 1} needs a name of up to 60 characters.`)
    const rn = r.name.trim()
    if (names.has(normalize(rn))) throw new PlanFileError(`Two routines are called "${rn}".`)
    names.add(normalize(rn))
    if (!Array.isArray(r.exercises) || r.exercises.length < 1 || r.exercises.length > 30) throw new PlanFileError(`"${rn}" needs 1 to 30 exercises.`)
    const exercises = r.exercises.map((e, j): PlanFileExercise => {
      const where = `"${rn}", exercise ${j + 1}`
      if (!isObj(e) || typeof e.name !== 'string' || !normalize(e.name) || e.name.trim().length > 60) throw new PlanFileError(`${where}: needs a name of up to 60 characters.`)
      if (!int(e.sets, 1, MAX_TARGET)) throw new PlanFileError(`${where}: sets must be a whole number from 1 to ${MAX_TARGET}.`)
      if (!int(e.repsMax, 1, MAX_TARGET)) throw new PlanFileError(`${where}: repsMax must be a whole number from 1 to ${MAX_TARGET}.`)
      if (e.repsMin !== undefined && (!int(e.repsMin, 1, MAX_TARGET) || e.repsMin > e.repsMax)) throw new PlanFileError(`${where}: repsMin must be a whole number from 1 up to repsMax.`)
      if (e.restSec !== undefined && !int(e.restSec, 10, REST_MAX_SEC)) throw new PlanFileError(`${where}: restSec must be a whole number from 10 to ${REST_MAX_SEC}.`)
      if (e.superset !== undefined && (typeof e.superset !== 'string' || !e.superset.trim())) throw new PlanFileError(`${where}: superset must be a label such as "a".`)
      return { name: e.name.trim(), sets: e.sets, repsMax: e.repsMax, ...(e.repsMin !== undefined ? { repsMin: e.repsMin } : {}), ...(e.restSec !== undefined ? { restSec: e.restSec } : {}), ...(e.superset !== undefined ? { superset: e.superset.trim() } : {}) }
    })
    // A label must join 2+ entries that sit next to each other.
    const labels = new Set(exercises.map((e) => e.superset).filter(Boolean))
    for (const l of labels) {
      const at = exercises.flatMap((e, k) => (e.superset === l ? [k] : []))
      if (at.length < 2 || at[at.length - 1] - at[0] !== at.length - 1) throw new PlanFileError(`"${rn}": superset "${l}" must cover two or more neighbouring exercises.`)
    }
    return { name: rn, exercises }
  })

  if (!Array.isArray(raw.schedule) || raw.schedule.length !== 7) throw new PlanFileError('schedule needs exactly 7 entries, Sunday first (a routine name or null).')
  const schedule = raw.schedule.map((s, d) => {
    if (s === null) return null
    if (typeof s !== 'string' || !names.has(normalize(s))) throw new PlanFileError(`schedule entry ${d + 1} names a routine that is not in the file.`)
    return routines.find((r) => normalize(r.name) === normalize(s))!.name
  })
  return { format: PLAN_FORMAT, version: PLAN_VERSION, routines, schedule }
}

const MUSCLE_RULES: [RegExp, string[]][] = [
  [/tricep|pushdown|skull|dip\b|close grip bench|kickback/, ['triceps']],
  [/bicep|curl/, ['biceps']],
  [/calf|calves/, ['calves']],
  [/hamstring|leg curl|romanian|stiff leg|good morning/, ['hamstrings', 'glutes']],
  [/glute|hip thrust|bridge/, ['glutes']],
  [/squat|lunge|leg press|leg extension|step up|quad/, ['quads', 'glutes']],
  [/rear delt|reverse fly|face pull/, ['shoulders', 'back']],
  [/shoulder|lateral raise|front raise|overhead press|military|delt|arnold|upright/, ['shoulders']],
  [/row|pull up|pullup|chin up|pulldown|lat |deadlift|shrug|back/, ['back']],
  [/chest|bench|fly|pec|push up|press ?up|crossover/, ['chest']],
  [/abs|crunch|plank|leg raise|sit up|core|twist/, ['core']],
  [/forearm|wrist/, ['forearms']],
]
const EQUIP_RULES: [RegExp, string][] = [
  [/barbell|\bez\b|bb |t bar/, 'barbell'], [/dumbbell|\bdb\b/, 'dumbbell'], [/kettlebell/, 'kettlebell'], [/cable|pulley|pulldown/, 'cable'],
  [/machine|smith|pec deck|leg press|supported|hack/, 'machine'], [/push up|pull up|pullup|chin up|plank|crunch|bodyweight|hanging/, 'bodyweight'],
]

/** Best-effort muscle group and equipment for an exercise the library does not know. Pure keyword rules. */
export function inferExercise(name: string): Pick<Exercise, 'muscleGroups' | 'equipment' | 'kind'> {
  const n = ` ${normalize(name)} `.trim()
  const muscleGroups = MUSCLE_RULES.find(([re]) => re.test(n))?.[1] ?? []
  const equipment = EQUIP_RULES.find(([re]) => re.test(`${n} `))?.[1] ?? 'other'
  return { muscleGroups, equipment, kind: equipment === 'bodyweight' ? 'bodyweight' : 'weighted' }
}

export interface ResolvedPlan {
  routines: Routine[]
  /** Routine id per weekday, Sunday first. */
  schedule: (string | null)[]
  /** Custom exercises to create (ids already assigned). */
  newExercises: Exercise[]
  /** Own rest times to set on exercises (existing or new). */
  restUpdates: { exerciseId: string; restSec: number }[]
}

/** Finds the library exercise for a plan name: exact name or alias, else the only exercise whose name/aliases contain every word. */
export function findExercise(name: string, library: Exercise[]): Exercise | undefined {
  const n = normalize(name)
  const exact = library.find((e) => normalize(e.name) === n) ?? library.find((e) => e.aliases.some((a) => normalize(a) === n))
  if (exact) return exact
  const hits = searchExercises(library, name)
  return hits.length === 1 ? hits[0] : undefined
}

/** Turns a validated plan file into routines, new custom exercises and rest times. Pure given `newId`. */
export function resolvePlanFile(file: PlanFile, library: Exercise[], newId: () => string): ResolvedPlan {
  const created: Exercise[] = []
  const rest = new Map<string, number>()
  const lookup = (name: string): Exercise => {
    const found = findExercise(name, [...library, ...created])
    if (found) return found
    const e: Exercise = { id: `custom-${newId()}`, name, ...inferExercise(name), isCustom: true, aliases: [] }
    created.push(e)
    return e
  }
  const routines: Routine[] = file.routines.map((r) => {
    const groups = new Map<string, string>()
    const seen = new Set<string>()
    const exercises = r.exercises.map((pe) => {
      const e = lookup(pe.name)
      if (seen.has(e.id)) throw new PlanFileError(`"${r.name}" lists ${e.name} twice.`)
      seen.add(e.id)
      if (pe.restSec !== undefined) rest.set(e.id, pe.restSec)
      let groupId: string | undefined
      if (pe.superset) { groupId = groups.get(pe.superset) ?? `grp-${newId()}`; groups.set(pe.superset, groupId) }
      return { exerciseId: e.id, targetSets: pe.sets, targetReps: pe.repsMax, ...(pe.repsMin !== undefined ? { repsMin: pe.repsMin } : {}), ...(groupId ? { groupId } : {}) }
    })
    return { id: newId(), name: r.name, exercises }
  })
  const byName = new Map(routines.map((r) => [normalize(r.name), r.id]))
  return {
    routines,
    schedule: file.schedule.map((s) => (s === null ? null : byName.get(normalize(s))!)),
    newExercises: created,
    restUpdates: [...rest].map(([exerciseId, restSec]) => ({ exerciseId, restSec })),
  }
}
