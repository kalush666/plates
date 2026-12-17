import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import mine from '../../fixtures/my-split.plan.json'
import { parsePlanFile, resolvePlanFile } from '../domain/planFile'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { importPlan, undoImportPlan } from './importPlan'
import { ensureLibrary } from './library'
import { PlatesDB, getSettings, saveSettings } from './schema'

let n = 0
const fresh = async () => { const d = new PlatesDB(`ip${n++}`); await d.exercises.bulkAdd(SEED_EXERCISES); await ensureLibrary(d); return d }
const resolve = async (d: PlatesDB) => resolvePlanFile(parsePlanFile(JSON.stringify(mine)), await d.exercises.toArray(), () => crypto.randomUUID())

describe('importPlan', () => {
  it('imports the owner plan: 7 routines, schedule, rest times, a superset, repsMax targets', async () => {
    const d = await fresh()
    const r = await resolve(d)
    expect(r.newExercises.map((e) => e.name)).toContain('Chest-supported row')
    await importPlan(r, d)
    const routines = await d.templates.toArray()
    expect(routines).toHaveLength(7)
    const s = (await getSettings(d)).schedule!
    expect(s).toHaveLength(7)
    expect((await d.templates.get(s[0]!))!.name).toBe('Day 1 - Chest + Biceps')
    expect((await d.templates.get(s[6]!))!.name).toContain('Day 7')
    const day7 = (await d.templates.get(s[6]!))!.exercises
    expect(day7[1].groupId).toBe(day7[2].groupId); expect(day7[1].groupId).toBeDefined()
    expect(day7[3]).toMatchObject({ targetSets: 3, targetReps: 15 })
    expect((await d.exercises.get('ex-squat'))?.restSec).toBe(120)
    expect((await d.exercises.get('ex-cable-fly'))?.restSec).toBe(60)
  })
  it('importing twice reuses identical routines and custom exercises', async () => {
    const d = await fresh()
    await importPlan(await resolve(d), d)
    const customs = await d.exercises.filter((e) => e.isCustom).count()
    const second = await importPlan(await resolve(d), d)
    expect(second.reused).toBe(7)
    expect(await d.templates.count()).toBe(7)
    expect(await d.exercises.filter((e) => e.isCustom).count()).toBe(customs)
  })
  it('a same-named routine with other content stays and the new one gets (plan)', async () => {
    const d = await fresh()
    await d.templates.add({ id: 'mine', name: 'Day 2 - Back', exercises: [] })
    await importPlan(await resolve(d), d)
    const names = (await d.templates.toArray()).map((t) => t.name)
    expect(names).toContain('Day 2 - Back'); expect(names).toContain('Day 2 - Back (plan)')
    expect(await d.templates.get('mine')).toBeDefined()
  })
  it('undo restores schedule, rest times and removes what was added; workouts are untouched', async () => {
    const d = await fresh()
    await d.workouts.add({ id: 'w', startedAt: 1, endedAt: 2, name: 'x', notes: '', source: 'app' })
    await saveSettings({ schedule: ['keep', null, null, null, null, null, null], weeklyGoal: 5 }, d)
    const r = await resolve(d)
    const done = await importPlan(r, d)
    expect((await getSettings(d)).weeklyGoal).toBe(5)
    await undoImportPlan(done, d)
    expect(await d.templates.count()).toBe(0)
    expect((await getSettings(d)).schedule![0]).toBe('keep')
    expect((await d.exercises.get('ex-squat'))?.restSec).toBeUndefined()
    expect(await d.exercises.filter((e) => e.isCustom).count()).toBe(0)
    expect(await d.workouts.count()).toBe(1)
  })
})
