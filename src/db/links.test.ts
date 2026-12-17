import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { runLink } from './links'
import { getDraft } from './repo'
import { PlatesDB, saveSettings } from './schema'

let n = 0
const fresh = () => new PlatesDB(`lk${n++}`)
const NOW = new Date(2026, 11, 17, 10).getTime() // a Thursday

describe('runLink', () => {
  it('start makes an empty draft, and never replaces a running one', async () => {
    const d = fresh()
    expect(await runLink({ kind: 'start' }, d, NOW)).toEqual({})
    const first = await getDraft(d)
    expect(first?.workout.name).toBe('Workout')
    const again = await runLink({ kind: 'start' }, d, NOW + 1000)
    expect(again.message).toMatch(/already in progress/)
    expect((await getDraft(d))?.workout.id).toBe(first?.workout.id)
  })
  it('rest-day marks today once, with an undo, and is harmless the second time', async () => {
    const d = fresh()
    const r = await runLink({ kind: 'rest-day' }, d, NOW)
    expect(r.message).toBe('Marked as rest day')
    expect(await d.restDays.toArray()).toEqual([{ date: '2026-12-17' }])
    expect((await runLink({ kind: 'rest-day' }, d, NOW)).message).toMatch(/already a rest day/)
    expect(await d.restDays.count()).toBe(1)
    await r.undo!()
    expect(await d.restDays.count()).toBe(0)
  })
  it('routine starts it; an unknown id says so and starts nothing', async () => {
    const d = fresh()
    await d.templates.put({ id: 'r1', name: 'Push day', exercises: [{ exerciseId: 'ex-bench', targetSets: 2, targetReps: 8 }] })
    expect(await runLink({ kind: 'routine', id: 'nope' }, d, NOW)).toEqual({ message: 'That routine no longer exists' })
    expect(await getDraft(d)).toBeUndefined()
    await runLink({ kind: 'routine', id: 'r1' }, d, NOW)
    expect((await getDraft(d))?.workout.name).toBe('Push day')
  })
  it("today starts today's planned routine, else an empty workout", async () => {
    const d = fresh()
    await d.templates.put({ id: 'r1', name: 'Pull day', exercises: [{ exerciseId: 'ex-row', targetSets: 1, targetReps: 8 }] })
    const sched = Array<string | null>(7).fill(null); sched[4] = 'r1' // Thursday
    await saveSettings({ schedule: sched }, d)
    await runLink({ kind: 'today' }, d, NOW)
    expect((await getDraft(d))?.workout.name).toBe('Pull day')
    const e = fresh()
    await runLink({ kind: 'today' }, e, NOW)
    expect((await getDraft(e))?.workout.name).toBe('Workout')
  })
})
