import { dayRange } from '../domain/calendar'
import { dayKey } from '../domain/streak'
import { db, getSettings, saveSettings, type PlatesDB } from './schema'

/** Mark or unmark a day as rest. Returns the new state. */
export async function toggleRestDay(date: string, d: PlatesDB = db): Promise<boolean> {
  return d.transaction('rw', d.restDays, async () => {
    if (await d.restDays.get(date)) { await d.restDays.delete(date); return false }
    await d.restDays.put({ date })
    return true
  })
}

/** Marks or unmarks a day as rest. Returns true when this changed something. */
export async function setRestDay(date: string, on: boolean, d: PlatesDB = db): Promise<boolean> {
  return d.transaction('rw', d.restDays, async () => {
    const has = !!(await d.restDays.get(date))
    if (has === on) return false
    if (on) await d.restDays.put({ date }); else await d.restDays.delete(date)
    return true
  })
}

/** One-off routine for a date. `undefined` removes the override so the weekly schedule applies again. */
export async function setPlan(date: string, templateId: string | null | undefined, d: PlatesDB = db): Promise<void> {
  if (templateId === undefined) await d.plan.delete(date)
  else await d.plan.put({ date, templateId })
}

/** Weekly schedule, one routine id (or null) per weekday, Sunday first. */
export async function setScheduleDay(weekday: number, templateId: string | null, d: PlatesDB = db): Promise<void> {
  const cur = (await getSettings(d)).schedule ?? Array<string | null>(7).fill(null)
  const next = [...cur]
  next[weekday] = templateId
  await saveSettings({ schedule: next }, d)
}

/** Everything the calendar needs for a range of days, in one read. */
export async function calendarData(firstKey: string, lastKey: string, d: PlatesDB = db) {
  const [from] = dayRange(firstKey)
  const [, to] = dayRange(lastKey)
  const [workouts, rest, plans, settings] = await Promise.all([
    d.workouts.where('startedAt').between(from, to, true, false).toArray(),
    d.restDays.where('date').between(firstKey, lastKey, true, true).toArray(),
    d.plan.where('date').between(firstKey, lastKey, true, true).toArray(),
    getSettings(d),
  ])
  return {
    workoutDays: new Set(workouts.map((w) => dayKey(w.startedAt))),
    restDays: new Set(rest.map((r) => r.date)),
    plans: new Map(plans.map((p) => [p.date, p.templateId])),
    schedule: settings.schedule,
  }
}
