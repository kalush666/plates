import type { ParsedWorkout } from './csv'
import { normalize, searchExercises } from './exercises'
import type { Exercise, Workout, WorkoutSet } from './types'

export interface NameMatch {
  name: string
  key: string
  sets: number
  /** Set when the name already matches a library exercise (by name or alias). */
  exerciseId?: string
  suggestions: Exercise[]
}

export type Resolution = { kind: 'map'; exerciseId: string } | { kind: 'create' } | { kind: 'skip' }

/** "Bench Press (Barbell)" -> "bench press": exports append the equipment in brackets. */
const stripBrackets = (name: string) => normalize(name.replace(/\([^)]*\)/g, ' '))

/** Exact name or alias first, then the same with the bracketed equipment removed. */
export function findExercise(name: string, exercises: Exercise[]): Exercise | undefined {
  for (const n of [normalize(name), stripBrackets(name)]) {
    if (!n) continue
    const hit = exercises.find((e) => normalize(e.name) === n || e.aliases.some((a) => normalize(a) === n))
    if (hit) return hit
  }
  return undefined
}

/** One entry per distinct exercise name in the file, matched or not. */
export function matchNames(workouts: ParsedWorkout[], exercises: Exercise[]): NameMatch[] {
  const byKey = new Map<string, NameMatch>()
  for (const w of workouts) {
    for (const s of w.sets) {
      const key = normalize(s.exerciseName)
      const cur = byKey.get(key)
      if (cur) { cur.sets++; continue }
      const hit = findExercise(s.exerciseName, exercises)
      byKey.set(key, {
        name: s.exerciseName, key, sets: 1, exerciseId: hit?.id,
        suggestions: hit ? [] : searchExercises(exercises, stripBrackets(s.exerciseName)).slice(0, 3),
      })
    }
  }
  return [...byKey.values()]
}

export interface ImportPlan {
  workouts: Workout[]
  sets: WorkoutSet[]
  newExercises: Exercise[]
  /** Names to remember on an existing exercise, so the next import matches without asking. */
  aliasAdds: { exerciseId: string; alias: string }[]
  alreadyImported: number
  skippedSets: number
}

/**
 * Turns parsed workouts into rows. Workout ids come from the file (start time + name), so importing the
 * same file twice adds nothing. Unknown names follow `resolutions` (default: create a custom exercise).
 */
export function buildImport(
  parsed: ParsedWorkout[], matches: NameMatch[], resolutions: Map<string, Resolution>,
  existingWorkoutIds: Set<string>, newId: () => string = () => crypto.randomUUID(),
): ImportPlan {
  const target = new Map<string, string | null>() // name key -> exercise id, null = skip
  const newExercises: Exercise[] = []
  const aliasAdds: ImportPlan['aliasAdds'] = []
  for (const m of matches) {
    if (m.exerciseId) { target.set(m.key, m.exerciseId); continue }
    const r = resolutions.get(m.key) ?? { kind: 'create' }
    if (r.kind === 'skip') target.set(m.key, null)
    else if (r.kind === 'map') { target.set(m.key, r.exerciseId); aliasAdds.push({ exerciseId: r.exerciseId, alias: m.name }) }
    else {
      const allZero = parsed.every((w) => w.sets.every((s) => normalize(s.exerciseName) !== m.key || s.weightKg === 0))
      const id = `custom-${newId()}`
      newExercises.push({ id, name: m.name, muscleGroups: [], equipment: 'other', kind: allZero ? 'bodyweight' : 'weighted', isCustom: true, aliases: [] })
      target.set(m.key, id)
    }
  }

  const plan: ImportPlan = { workouts: [], sets: [], newExercises, aliasAdds, alreadyImported: 0, skippedSets: 0 }
  for (const w of parsed) {
    if (existingWorkoutIds.has(w.id)) { plan.alreadyImported++; continue }
    const kept = w.sets.filter((s) => target.get(normalize(s.exerciseName)) != null)
    plan.skippedSets += w.sets.length - kept.length
    if (!kept.length) continue
    plan.workouts.push({ id: w.id, startedAt: w.startedAt, endedAt: w.endedAt, name: w.name, notes: w.notes, source: w.source })
    kept.forEach((s, i) => plan.sets.push({
      id: `${w.id}-${i}`, workoutId: w.id, exerciseId: target.get(normalize(s.exerciseName))!, order: i,
      weightKg: s.weightKg, reps: s.reps, isWarmup: s.isWarmup, completedAt: w.startedAt + i + 1,
      ...(s.rpe ? { rpe: s.rpe } : {}), ...(s.setType ? { setType: s.setType } : {}), ...(s.note ? { note: s.note } : {}),
    }))
  }
  return plan
}
