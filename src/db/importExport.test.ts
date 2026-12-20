import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import hevyCsv from '../../fixtures/hevy-sample.csv?raw'
import strongCsv from '../../fixtures/strong-sample.csv?raw'
import { BACKUP_VERSION, decodeBackup, encodeBackup } from '../domain/backup'
import { parseWorkoutCsv } from '../domain/csv'
import { buildImport, matchNames } from '../domain/importer'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { applyImport, exportBackup, markBackedUp, readAll, restoreBackup } from './importExport'
import { loadGame } from './game'
import { bundledExercises } from './library'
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
    await d.exercises.bulkPut(await bundledExercises()) // a full install: seeds and library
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
  it('never backs up the lock-screen alert setup, and a restore keeps this device\'s own', async () => {
    const d = await fresh()
    await d.settings.put({ id: 'main', unit: 'kg', weeklyGoal: 3, restDefaultSec: 90, restPush: { enabled: true, workerUrl: 'https://w.example.com' } })
    const text = await exportBackup(d, 5000)
    expect(text).not.toContain('restPush')
    expect(text).not.toContain('w.example.com')
    const other = await fresh()
    await other.settings.put({ id: 'main', unit: 'kg', weeklyGoal: 3, restDefaultSec: 90, restPush: { enabled: true, workerUrl: 'https://mine.example.com' } })
    await restoreBackup(decodeBackup(text), other)
    expect((await other.settings.get('main'))?.restPush).toEqual({ enabled: true, workerUrl: 'https://mine.example.com' })
  })
  it('the file leaves out the bundled library but keeps custom exercises and what the user changed on a bundled one', async () => {
    const d = await fresh()
    await d.exercises.bulkPut(await bundledExercises())
    const bench = (await d.exercises.get('ex-bench-press'))!
    await d.exercises.update(bench.id, { restSec: 150, aliases: [...bench.aliases, 'flat press'] })
    await d.exercises.add({ id: 'custom-1', name: 'Zercher squat', muscleGroups: ['quads'], equipment: 'barbell', kind: 'weighted', isCustom: true, aliases: [] })
    const total = await d.exercises.count()
    expect(total).toBeGreaterThan(900)
    const text = await exportBackup(d, 1)
    const file = JSON.parse(text)
    expect(file.version).toBe(BACKUP_VERSION)
    expect(file.exercises.map((e: { id: string }) => e.id)).toEqual(['custom-1'])
    expect(file.exerciseTweaks).toEqual([{ id: 'ex-bench-press', restSec: 150, aliases: [...bench.aliases, 'flat press'] }])
    expect(text.length).toBeLessThan(5000) // was the whole library, close to a megabyte

    const other = await fresh()
    await restoreBackup(decodeBackup(text), other)
    expect(await other.exercises.count()).toBe(total)
    expect(await other.exercises.get('ex-bench-press')).toMatchObject({ restSec: 150, aliases: bench.aliases.concat('flat press') })
    expect((await other.exercises.get('custom-1'))?.name).toBe('Zercher squat')
    const { settings: _a, ...a } = await readAll(other), { settings: _b, ...b } = await readAll(d)
    expect(a).toEqual(b)
  })
  it('a bundled exercise whose core fields differ, or that the app no longer ships, stays in the file in full', async () => {
    const d = await fresh()
    await d.exercises.bulkPut(await bundledExercises())
    await d.exercises.update('ex-bench-press', { name: 'My bench' })
    await d.exercises.add({ id: 'fed-gone-from-app', name: 'Old library move', muscleGroups: ['chest'], equipment: 'cable', kind: 'weighted', isCustom: false, aliases: [] })
    const ids = JSON.parse(await exportBackup(d, 1)).exercises.map((e: { id: string }) => e.id).sort()
    expect(ids).toEqual(['ex-bench-press', 'fed-gone-from-app'])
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

describe('restoring files from older versions', () => {
  const ex = { id: 'ex-bench-press', name: 'Bench press', muscleGroups: ['chest'], equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] }
  const w = { id: 'w1', startedAt: 1_700_000_000_000, endedAt: 1_700_003_600_000, name: 'Push', notes: '', source: 'app' }
  const set = (id: string, extra = {}) => ({ id, workoutId: 'w1', exerciseId: 'ex-bench-press', order: 0, weightKg: 60, reps: 5, isWarmup: false, completedAt: 1_700_000_100_000, ...extra })
  const file = (version: number, extra: Record<string, unknown> = {}, sets = version >= 4 ? [set('s1', { setType: 'normal' }), set('s2', { isWarmup: true, setType: 'warmup' })] : [set('s1'), set('s2', { isWarmup: true })]) =>
    JSON.stringify({ app: 'plates', version, exportedAt: 1, exercises: [ex], workouts: [w], sets, templates: [], unlocks: [], ...extra })

  it.each([
    ['v1 (no rest days, no set types)', file(1)],
    ['v2 (rest days and plans)', file(2, { restDays: [{ date: '2026-01-02' }], plans: [{ date: '2026-01-03', templateId: null }] })],
    ['v5 (set types, notes, supersets, full exercise list)', file(5, { settings: { unit: 'lb', weeklyGoal: 4, restDefaultSec: 90 } }, [set('s1', { setType: 'drop', note: 'ok', groupId: 'g' }), set('s2', { isWarmup: true, setType: 'warmup' })])],
    ['v6 (body log)', file(6, { body: [{ date: '2026-01-04', weightKg: 80 }] })],
  ])('%s', async (_n, text) => {
    const d = await fresh()
    await d.exercises.bulkPut(await bundledExercises())
    await restoreBackup(decodeBackup(text), d)
    expect(await d.workouts.count()).toBe(1)
    const sets = await d.sets.toArray()
    expect(sets.map((s) => s.id).sort()).toEqual(['s1', 's2'])
    // every set has a type, also in files from before set types
    expect(sets.every((s) => s.setType !== undefined)).toBe(true)
    expect(sets.find((s) => s.id === 's2')?.setType).toBe('warmup')
    expect((await d.exercises.get('ex-bench-press'))?.name).toBe('Bench press')
    expect(await d.exercises.count()).toBeGreaterThan(900) // the library is back, whatever the file carried
  })
  it('v5 content survives untouched, v2 restore keeps rest days and plans, v6 keeps the body log', async () => {
    const d = await fresh()
    await restoreBackup(decodeBackup(file(5, {}, [set('s1', { setType: 'drop', note: 'ok', tags: ['Hard'], groupId: 'g' })])), d)
    expect(await d.sets.get('s1')).toMatchObject({ setType: 'drop', note: 'ok', tags: ['Hard'], groupId: 'g' })
    await restoreBackup(decodeBackup(file(2, { restDays: [{ date: '2026-01-02' }], plans: [{ date: '2026-01-03', templateId: null }] })), d)
    expect(await d.restDays.count()).toBe(1)
    expect(await d.plan.count()).toBe(1)
    await restoreBackup(decodeBackup(file(6, { body: [{ date: '2026-01-04', weightKg: 80 }] })), d)
    expect((await d.body.toArray())[0]).toMatchObject({ date: '2026-01-04', weightKg: 80 })
  })
  it('a damaged tweak list is rejected', () => {
    expect(() => decodeBackup(file(7, { exerciseTweaks: [{ id: 'x', restSec: 'long' }] }))).toThrow(/exerciseTweaks/)
  })
})
