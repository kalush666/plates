import { ACHIEVEMENTS } from '../domain/achievements'
import { encodeBackup, type BackupData } from '../domain/backup'
import { normalize } from '../domain/exercises'
import type { ImportPlan } from '../domain/importer'
import { loadGame } from './game'
import { medalsEarned } from '../domain/quests'
import { loadQuests } from './quests'
import { db, getSettings, type PlatesDB } from './schema'

const ALL = (d: PlatesDB) => [d.exercises, d.workouts, d.sets, d.templates, d.settings, d.unlocks, d.restDays, d.plan, d.body]

export async function readAll(d: PlatesDB = db): Promise<BackupData> {
  const [exercises, workouts, sets, templates, unlocks, settings, restDays, plans, body] = await Promise.all([
    d.exercises.toArray(), d.workouts.toArray(), d.sets.toArray(), d.templates.toArray(), d.unlocks.toArray(), d.settings.get('main'),
    d.restDays.toArray(), d.plan.toArray(), d.body.toArray(),
  ])
  const { id: _id, ...rest } = settings ?? { id: 'main' as const }
  return { exercises, workouts, sets, templates, unlocks, restDays, plans, body, ...(settings ? { settings: rest as BackupData['settings'] } : {}) }
}

/** Backup file text. The file carries `now` as its last-backup time; call `markBackedUp` once the user actually saved it. */
export async function exportBackup(d: PlatesDB = db, now = Date.now()): Promise<string> {
  const data = await readAll(d)
  return encodeBackup({ ...data, settings: { ...(data.settings ?? (await getSettings(d))), lastBackupAt: now } }, now)
}

/** Records that a backup was saved, so the app can show "Last backup today". Not called when the share sheet was cancelled. */
export async function markBackedUp(d: PlatesDB = db, now = Date.now()): Promise<void> {
  await d.settings.put({ ...(await getSettings(d)), id: 'main', lastBackupAt: now })
}

/**
 * Replaces everything (except the in-progress draft) with the backup, in one transaction.
 * Returns what was there before, so the caller can offer Undo.
 */
export async function restoreBackup(data: BackupData, d: PlatesDB = db): Promise<BackupData> {
  return d.transaction('rw', ALL(d), async () => {
    const previous = await readAll(d)
    await Promise.all(ALL(d).map((t) => t.clear()))
    await d.exercises.bulkPut(data.exercises)
    await d.workouts.bulkPut(data.workouts)
    await d.sets.bulkPut(data.sets)
    await d.templates.bulkPut(data.templates)
    await d.unlocks.bulkPut(data.unlocks)
    await d.restDays.bulkPut(data.restDays ?? [])
    await d.plan.bulkPut(data.plans ?? [])
    await d.body.bulkPut(data.body ?? [])
    if (data.settings) await d.settings.put({ ...data.settings, id: 'main' })
    return previous
  })
}

export interface WelcomeBack {
  workouts: number
  sets: number
  from: number
  to: number
  xp: number
  level: number
  longestStreak: number
  prCount: number
  unlocked: string[]
  alreadyImported: number
  skippedSets: number
}

/**
 * Writes the plan (exercises, aliases, workouts, sets) in one transaction, then recalculates the game
 * from the full log. Everything the import earned is reported once, and recorded as unlocked so the
 * normal Finish screen does not celebrate it again.
 */
export async function applyImport(plan: ImportPlan, d: PlatesDB = db, now = Date.now()): Promise<WelcomeBack> {
  return d.transaction('rw', [d.exercises, d.workouts, d.sets, d.settings, d.unlocks, d.restDays], async () => {
    const before = await loadGame(d, now)
    if (plan.newExercises.length) await d.exercises.bulkPut(plan.newExercises)
    for (const { exerciseId, alias } of plan.aliasAdds) {
      const e = await d.exercises.get(exerciseId)
      if (e && !e.aliases.some((a) => normalize(a) === normalize(alias))) await d.exercises.update(exerciseId, { aliases: [...e.aliases, alias] })
    }
    await d.workouts.bulkPut(plan.workouts)
    await d.sets.bulkPut(plan.sets)

    const after = await loadGame(d, now)
    const have = new Set((await d.unlocks.toCollection().primaryKeys()) as string[])
    const unlocked = ACHIEVEMENTS.filter((a) => a.test(after.stats) && !have.has(a.id)).map((a) => a.id)
    await d.unlocks.bulkPut(unlocked.map((achievementId) => ({ achievementId, unlockedAt: now })))
    // Medals earned by the imported history are recorded silently, like achievements.
    await d.unlocks.bulkPut(medalsEarned((await loadQuests(d, now)).stats).filter((id) => !have.has(id)).map((achievementId) => ({ achievementId, unlockedAt: now })))
    const times = plan.workouts.map((w) => w.startedAt)
    return {
      workouts: plan.workouts.length, sets: plan.sets.length,
      from: times.length ? Math.min(...times) : 0, to: times.length ? Math.max(...times) : 0,
      xp: after.totalXp - before.totalXp, level: after.level.level, longestStreak: after.stats.longestStreak,
      prCount: after.prCount - before.prCount, unlocked,
      alreadyImported: plan.alreadyImported, skippedSets: plan.skippedSets,
    }
  })
}
