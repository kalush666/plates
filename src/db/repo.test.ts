import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { addSet, startDraft, toggleDone, finalize, updateSet } from '../domain/logger'
import { clearDraft, deleteWorkout, getDraft, lastSeed, restoreWorkout, saveDraft, saveFinished } from './repo'
import { PlatesDB } from './schema'

let n = 0
const fresh = () => new PlatesDB(`t${n++}`)

function finished(id: string, at: number, weightKg: number) {
  let d = addSet(startDraft(id, 'W', at), 'bench', `${id}-a`)
  d = updateSet(d, `${id}-a`, { weightKg, reps: 5 })
  d = addSet(d, 'bench', `${id}-b`)
  return finalize(toggleDone(toggleDone(d, `${id}-a`, at + 1), `${id}-b`, at + 2), at + 10)!
}

describe('draft', () => {
  it('survives a "reload" (new read) and clears', async () => {
    const d = fresh()
    await saveDraft(addSet(startDraft('w', 'W', 1), 'bench', 's'), d)
    expect((await getDraft(d))?.sets).toHaveLength(1)
    await clearDraft(d)
    expect(await getDraft(d)).toBeUndefined()
  })
})

describe('finish / delete / undo', () => {
  it('saveFinished writes rows and clears draft in one go', async () => {
    const d = fresh()
    await saveDraft(startDraft('w1', 'W', 1), d)
    await saveFinished(finished('w1', 100, 60), d)
    expect(await d.workouts.count()).toBe(1)
    expect(await d.sets.count()).toBe(2)
    expect(await getDraft(d)).toBeUndefined()
  })
  it('delete then restore round-trips', async () => {
    const d = fresh()
    await saveFinished(finished('w1', 100, 60), d)
    const removed = await deleteWorkout('w1', d)
    expect(await d.sets.count()).toBe(0)
    await restoreWorkout(removed!, d)
    expect(await d.sets.count()).toBe(2)
  })
  it('lastSeed returns the most recent session, not an older one', async () => {
    const d = fresh()
    await saveFinished(finished('old', 100, 50), d)
    await saveFinished(finished('new', 500, 70), d)
    expect(await lastSeed('bench', d)).toEqual({ weightKg: 70, reps: 5 })
    expect(await lastSeed('nothing', d)).toBeUndefined()
  })
})

describe('recentSessions', () => {
  it('returns the last n sessions, newest first, without warm-ups', async () => {
    const d = fresh()
    for (const [i, w] of [60, 62.5, 65, 67.5, 70].entries()) await saveFinished(finished(`w${i}`, 1000 * (i + 1), w), d)
    const { recentSessions } = await import('./repo')
    const s = await recentSessions('bench', 3, d)
    expect(s.map((x) => x[0].weightKg)).toEqual([70, 67.5, 65])
    expect(s[0]).toHaveLength(2)
    expect(await recentSessions('nope', 3, d)).toEqual([])
  })
})
