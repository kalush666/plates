import { normalize } from '../domain/exercises'
import type { ResolvedPlan } from '../domain/planFile'
import type { Routine } from '../domain/routines'
import { db, getSettings, saveSettings, type PlatesDB } from './schema'

export interface PlanImported {
  routineIds: string[]
  exerciseIds: string[]
  previousSchedule: (string | null)[] | undefined
  /** Own rest time before the import (undefined = none), per exercise that got one. */
  previousRest: { exerciseId: string; restSec: number | undefined }[]
  /** Routines that already existed identically and were reused. */
  reused: number
}

/** Same exercises in the same order with the same targets and the same grouping (group ids themselves are ignored). */
function sameContent(a: Routine, b: Routine): boolean {
  if (a.exercises.length !== b.exercises.length) return false
  return a.exercises.every((x, i) => {
    const y = b.exercises[i]
    const linked = (r: Routine, k: number) => r.exercises[k].groupId !== undefined && r.exercises[k].groupId === r.exercises[k + 1]?.groupId
    return x.exerciseId === y.exerciseId && x.targetSets === y.targetSets && x.targetReps === y.targetReps && x.repsMin === y.repsMin && linked(a, i) === linked(b, i)
  })
}

/**
 * Saves a resolved plan file in one transaction: new custom exercises, routines, own rest times and the weekly schedule.
 * Existing routines stay; a routine that already exists with the same name and content is reused (so importing the same
 * file twice adds nothing), one with the same name but other content gets " (plan)". Workouts, sets and all other settings are untouched.
 */
export async function importPlan(plan: ResolvedPlan, d: PlatesDB = db): Promise<PlanImported> {
  return d.transaction('rw', d.templates, d.settings, d.exercises, async () => {
    const existing = await d.templates.toArray()
    const taken = new Set(existing.map((r) => normalize(r.name)))
    const finalId = new Map<string, string>()
    const toAdd: Routine[] = []
    let reused = 0
    for (const r of plan.routines) {
      const twin = existing.find((x) => normalize(x.name) === normalize(r.name) && sameContent(x, r))
      if (twin) { finalId.set(r.id, twin.id); reused++; continue }
      const name = taken.has(normalize(r.name)) ? `${r.name} (plan)` : r.name
      taken.add(normalize(name))
      finalId.set(r.id, r.id)
      toAdd.push({ ...r, name })
    }
    if (plan.newExercises.length) await d.exercises.bulkAdd(plan.newExercises)
    if (toAdd.length) await d.templates.bulkPut(toAdd)

    const previousRest: PlanImported['previousRest'] = []
    for (const u of plan.restUpdates) {
      const e = await d.exercises.get(u.exerciseId)
      if (!e) continue
      previousRest.push({ exerciseId: e.id, restSec: e.restSec })
      await d.exercises.put({ ...e, restSec: u.restSec })
    }
    const previousSchedule = (await getSettings(d)).schedule
    await saveSettings({ schedule: plan.schedule.map((id) => (id ? finalId.get(id)! : null)) }, d)
    return { routineIds: toAdd.map((r) => r.id), exerciseIds: plan.newExercises.map((e) => e.id), previousSchedule, previousRest, reused }
  })
}

export async function undoImportPlan(a: PlanImported, d: PlatesDB = db): Promise<void> {
  await d.transaction('rw', d.templates, d.settings, d.exercises, async () => {
    await d.templates.bulkDelete(a.routineIds)
    for (const p of a.previousRest) {
      const e = await d.exercises.get(p.exerciseId)
      if (!e) continue
      const { restSec: _, ...rest } = e
      await d.exercises.put(p.restSec === undefined ? rest : { ...rest, restSec: p.restSec })
    }
    await d.exercises.bulkDelete(a.exerciseIds)
    await saveSettings({ schedule: a.previousSchedule }, d)
  })
}
