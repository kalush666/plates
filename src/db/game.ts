import { analyze, summarize, type FinishSummary, type GameState } from '../domain/game'
import { isDone, type DraftWorkout } from '../domain/logger'
import { findPrs, type PrDetail, type PrResult } from '../domain/pr'
import type { PrKind } from '../domain/types'
import { medalsEarned, newlyDone } from '../domain/quests'
import { loadQuests } from './quests'
import { db, getSettings, type PlatesDB } from './schema'

/** Derive the whole game state from the stored log. Nothing but unlock timestamps is cached. */
export async function loadGame(d: PlatesDB = db, now = Date.now()): Promise<GameState> {
  const [workouts, sets, exercises, settings, rest] = await Promise.all([
    d.workouts.toArray(), d.sets.toArray(), d.exercises.toArray(), getSettings(d), d.restDays.toArray(),
  ])
  return analyze({ workouts, sets, exercises, bodyweightKg: settings.bodyweightKg, weeklyGoal: settings.weeklyGoal, restDays: rest.map((r) => r.date), now })
}

/**
 * Save a finished workout, record newly earned unlocks and clear the draft in one transaction.
 * Returns what the Finish screen shows.
 */
export async function finishWorkout(f: DraftWorkout, d: PlatesDB = db, clock = f.workout.endedAt): Promise<FinishSummary> {
  return d.transaction('rw', [d.workouts, d.sets, d.draft, d.exercises, d.settings, d.unlocks, d.restDays], async () => {
    const now = clock
    const before = await loadGame(d, now)
    const questsBefore = await loadQuests(d, now)
    await d.workouts.put(f.workout)
    await d.sets.bulkPut(f.sets)
    await d.draft.delete('current')
    const after = await loadGame(d, now)
    const have = new Set(await d.unlocks.toCollection().primaryKeys() as string[])
    const summary = summarize(before, after, f.workout.id, f.sets, have)
    await d.unlocks.bulkPut(summary.unlocked.map((achievementId) => ({ achievementId, unlockedAt: now })))
    // Weekly quests and medals: a layer on top of the game, derived the same way.
    const questsAfter = await loadQuests(d, now)
    const medals = medalsEarned(questsAfter.stats).filter((id) => !have.has(id))
    await d.unlocks.bulkPut(medals.map((achievementId) => ({ achievementId, unlockedAt: now })))
    return { ...summary, quests: newlyDone(questsBefore, questsAfter).map((n) => ({ id: n.quest.id, title: n.quest.title })), medals }
  })
}

async function draftPrResult(draft: DraftWorkout, d: PlatesDB): Promise<PrResult | undefined> {
  const done = draft.sets.filter(isDone)
  if (!done.length) return undefined
  const ids = [...new Set(done.map((s) => s.exerciseId))]
  const [history, exercises, settings] = await Promise.all([
    d.sets.where('exerciseId').anyOf(ids).toArray(), d.exercises.bulkGet(ids), getSettings(d),
  ])
  const workouts = await d.workouts.bulkGet([...new Set(history.map((s) => s.workoutId))])
  const ex = new Map(exercises.flatMap((e) => (e ? [[e.id, e] as const] : [])))
  const known = workouts.flatMap((w) => (w ? [w] : []))
  return findPrs([...known, draft.workout], [...history, ...done], ex, settings.bodyweightKg)
}

/** Records the in-progress workout's done sets would set, for the "PR" badge on a row. */
export async function draftPrs(draft: DraftWorkout, d: PlatesDB = db): Promise<Map<string, PrKind[]>> {
  return (await draftPrResult(draft, d))?.sets ?? new Map()
}

/** The same records with old and new values, for the PR note under a set. */
export async function draftPrDetails(draft: DraftWorkout, d: PlatesDB = db): Promise<Map<string, PrDetail[]>> {
  return (await draftPrResult(draft, d))?.details ?? new Map()
}
