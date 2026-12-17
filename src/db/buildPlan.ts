import { normalize } from '../domain/exercises'
import type { Plan } from '../domain/planBuilder'
import { db, getSettings, saveSettings, type PlatesDB } from './schema'

export interface Applied { routineIds: string[]; previousSchedule: (string | null)[] | undefined }

/** Saves the plan's routines and replaces the weekly schedule, in one transaction. Existing routines are kept. */
export async function applyPlan(plan: Plan, d: PlatesDB = db): Promise<Applied> {
  return d.transaction('rw', d.templates, d.settings, async () => {
    const taken = new Set((await d.templates.toArray()).map((r) => normalize(r.name)))
    const rename = new Map<string, string>()
    for (const r of plan.routines) {
      const name = taken.has(normalize(r.name)) ? `${r.name} (plan)` : r.name
      rename.set(r.id, name)
    }
    await d.templates.bulkPut(plan.routines.map((r) => ({ ...r, name: rename.get(r.id)! })))
    const previousSchedule = (await getSettings(d)).schedule
    await saveSettings({ schedule: plan.schedule }, d)
    return { routineIds: plan.routines.map((r) => r.id), previousSchedule }
  })
}

export async function undoPlan(a: Applied, d: PlatesDB = db): Promise<void> {
  await d.transaction('rw', d.templates, d.settings, async () => {
    await d.templates.bulkDelete(a.routineIds)
    await saveSettings({ schedule: a.previousSchedule }, d)
  })
}
