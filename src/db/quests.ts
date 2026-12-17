import { medalsEarned, questReport, type QuestReport } from '../domain/quests'
import { db, getSettings, type PlatesDB } from './schema'

/** Quests for every week since the first workout, derived from the log. Call inside a transaction that includes the tables below. */
export async function loadQuests(d: PlatesDB = db, now = Date.now()): Promise<QuestReport> {
  const [workouts, sets, exercises, settings, rest] = await Promise.all([
    d.workouts.toArray(), d.sets.toArray(), d.exercises.toArray(), getSettings(d), d.restDays.toArray(),
  ])
  return questReport({ workouts, sets, exercises, bodyweightKg: settings.bodyweightKg, weeklyGoal: settings.weeklyGoal, restDays: rest.map((r) => r.date), now })
}

/** Records medals that are earned but not yet cached (dated `now`). Returns the ids it wrote. */
export async function syncMedals(d: PlatesDB = db, now = Date.now()): Promise<string[]> {
  return d.transaction('rw', [d.workouts, d.sets, d.exercises, d.settings, d.restDays, d.unlocks], async () => {
    const earned = medalsEarned((await loadQuests(d, now)).stats)
    const have = new Set((await d.unlocks.toCollection().primaryKeys()) as string[])
    const fresh = earned.filter((id) => !have.has(id))
    await d.unlocks.bulkPut(fresh.map((achievementId) => ({ achievementId, unlockedAt: now })))
    return fresh
  })
}
