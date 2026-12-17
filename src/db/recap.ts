import { weekSummary, type WeekSummary } from '../domain/weekSummary'
import { db, getSettings, type PlatesDB } from './schema'

export interface RecapData { summary: WeekSummary; names: Map<string, string>; unit: 'kg' | 'lb' }

/** Read-only: the summary of the week starting at `startKey` plus the names to show. */
export async function loadRecap(startKey: string, d: PlatesDB = db, now = Date.now()): Promise<RecapData> {
  const [workouts, sets, exercises, settings, rest] = await Promise.all([
    d.workouts.toArray(), d.sets.toArray(), d.exercises.toArray(), getSettings(d), d.restDays.toArray(),
  ])
  const summary = weekSummary({ workouts, sets, exercises, bodyweightKg: settings.bodyweightKg, weeklyGoal: settings.weeklyGoal, restDays: rest.map((r) => r.date), now }, startKey)
  return { summary, names: new Map(exercises.map((e) => [e.id, e.name])), unit: settings.unit }
}
