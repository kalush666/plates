import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { addSet, finalize, startDraft, toggleDone, updateSet } from '../domain/logger'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { draftPrs, finishWorkout, loadGame } from './game'
import { saveDraft } from './repo'
import { PlatesDB } from './schema'

let n = 0
const fresh = async () => { const d = new PlatesDB(`g${n++}`); await d.exercises.bulkAdd(SEED_EXERCISES); return d }
const BENCH = 'ex-bench-press'

function workout(id: string, at: number, kg: number) {
  let d = addSet(startDraft(id, 'W', at), BENCH, `${id}-a`)
  d = toggleDone(updateSet(d, `${id}-a`, { weightKg: kg, reps: 5 }), `${id}-a`, at + 1)
  return d
}

describe('finishWorkout', () => {
  it('saves, clears the draft, returns the summary and records unlocks once', async () => {
    const d = await fresh()
    const d1 = workout('w1', 1000, 60)
    await saveDraft(d1, d)
    const s1 = await finishWorkout(finalize(d1, 2000)!, d)
    expect(s1.xp).toBe(63)
    expect(s1.unlocked).toEqual(['first-workout'])
    expect(await d.draft.count()).toBe(0)

    const s2 = await finishWorkout(finalize(workout('w2', 3000, 65), 4000)!, d)
    expect(s2.prs).toHaveLength(2) // set record + workout volume
    expect(s2.unlocked).toEqual(['pr-1']) // first-workout is not celebrated twice
    expect((await d.unlocks.toArray()).filter((u) => !u.achievementId.startsWith('medal-'))).toHaveLength(2)
    // Quests and medals ride along: the PR in w2 completes this week's "Set a personal record" quest, which earns the first medal once.
    expect(s1.quests).toEqual([])
    expect(s2.quests).toEqual([{ id: 'prs', title: 'Set a personal record' }])
    expect(s1.medals).toEqual([])
    expect(s2.medals).toEqual(['medal-quest-1'])
    expect((await loadGame(d, 5000)).totalXp).toBe(63 + 263)
  })
})

describe('draftPrs', () => {
  it('flags a done set that beats history, not the first-ever set', async () => {
    const d = await fresh()
    const d1 = workout('w1', 1000, 60)
    expect((await draftPrs(d1, d)).size).toBe(0)
    await finishWorkout(finalize(d1, 2000)!, d)
    const d2 = workout('w2', 3000, 65)
    expect([...(await draftPrs(d2, d)).keys()]).toEqual(['w2-a'])
  })
})
