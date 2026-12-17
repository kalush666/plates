import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import hevyCsv from '../../fixtures/hevy-sample.csv?raw'
import strongCsv from '../../fixtures/strong-sample.csv?raw'
import { decodeBackup, encodeBackup } from '../domain/backup'
import { parseWorkoutCsv } from '../domain/csv'
import { buildImport, matchNames } from '../domain/importer'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { applyImport, exportBackup, markBackedUp, readAll, restoreBackup } from './importExport'
import { loadGame } from './game'
import { PlatesDB } from './schema'

let n = 0
const fresh = async () => { const d = new PlatesDB(`ie${n++}`); await d.exercises.bulkAdd(SEED_EXERCISES); return d }

async function plan(d: PlatesDB, csv: string, unit: 'kg' | 'lb', choices = new Map()) {
  const { workouts } = parseWorkoutCsv(csv, unit)
  const exercises = await d.exercises.toArray()
  const ids = new Set((await d.workouts.toCollection().primaryKeys()) as string[])
  return buildImport(workouts, matchNames(workouts, exercises), choices, ids)
}

describe('applyImport', () => {
  it('writes rows, creates custom exercises, recalculates and reports once', async () => {
    const d = await fresh()
    const w = await applyImport(await plan(d, strongCsv, 'lb'), d, Date.now())
    expect(w).toMatchObject({ workouts: 3, sets: 10 })
    expect(w.xp).toBe((await loadGame(d)).totalXp)
    expect(w.unlocked).toContain('first-workout')
    expect(w.prCount).toBeGreaterThan(0) // 140 lb-run beats 135 on the later bench day
    expect((await d.exercises.where('name').equals('Sled Push').first())?.isCustom).toBe(true)
    const unlocks = await d.unlocks.toArray()
    expect(unlocks.filter((u) => !u.achievementId.startsWith('medal-'))).toHaveLength(w.unlocked.length)
    expect(unlocks.some((u) => u.achievementId === 'medal-quest-1')).toBe(true) // medals earned by the history are recorded silently
  })
  it('re-importing the same file changes nothing', async () => {
    const d = await fresh()
    await applyImport(await plan(d, strongCsv, 'lb'), d)
    const w2 = await applyImport(await plan(d, strongCsv, 'lb'), d)
    expect(w2).toMatchObject({ workouts: 0, sets: 0, alreadyImported: 3, xp: 0, unlocked: [] })
    expect(await d.workouts.count()).toBe(3)
  })
  it('a mapped name is stored as an alias and matches automatically next time', async () => {
    const d = await fresh()
    const first = await plan(d, hevyCsv, 'kg')
    const hyper = matchNames(parseWorkoutCsv(hevyCsv).workouts, await d.exercises.toArray()).find((m) => m.name.startsWith('Hyper'))!
    const mapped = await plan(d, hevyCsv, 'kg', new Map([[hyper.key, { kind: 'map', exerciseId: 'ex-deadlift' }]]))
    expect(first.newExercises.length).toBeGreaterThan(0)
    await applyImport(mapped, d)
    expect((await d.exercises.get('ex-deadlift'))!.aliases).toContain('Hyper Extension (Back Extension)')
    const next = matchNames(parseWorkoutCsv(hevyCsv).workouts, await d.exercises.toArray())
    expect(next.find((m) => m.name.startsWith('Hyper'))!.exerciseId).toBe('ex-deadlift')
  })
})

describe('backup / restore', () => {
  it('export -> wipe -> restore gives back identical data', async () => {
    const d = await fresh()
    await applyImport(await plan(d, strongCsv, 'lb'), d)
    const text = await exportBackup(d, 5000)
    expect((await d.settings.get('main'))?.lastBackupAt).toBeUndefined() // not stamped until saved
    expect(JSON.parse(text).settings.lastBackupAt).toBe(5000) // the file itself carries the time
    await markBackedUp(d, 5000)
    expect((await d.settings.get('main'))?.lastBackupAt).toBe(5000)
    const snapshot = await readAll(d)

    const other = await fresh()
    await restoreBackup(decodeBackup(text), other)
    expect(await readAll(other)).toEqual(snapshot)
  })
  it('restore replaces existing data and returns the previous state for undo', async () => {
    const d = await fresh()
    await applyImport(await plan(d, strongCsv, 'lb'), d)
    const empty = decodeBackup(encodeBackup({ exercises: SEED_EXERCISES, workouts: [], sets: [], templates: [], unlocks: [] }, 1))
    const previous = await restoreBackup(empty, d)
    expect(await d.workouts.count()).toBe(0)
    expect(await d.unlocks.count()).toBe(0)
    await restoreBackup(previous, d)
    expect(await d.workouts.count()).toBe(3)
  })
  it('does not touch the in-progress draft', async () => {
    const d = await fresh()
    await d.draft.put({ id: 'current', workout: { id: 'x', startedAt: 1, endedAt: 0, name: 'W', notes: '', source: 'app' }, sets: [] })
    await restoreBackup(decodeBackup(encodeBackup(await readAll(d), 1)), d)
    expect(await d.draft.count()).toBe(1)
  })
})
