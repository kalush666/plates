import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { decodeBackup, encodeBackup } from '../domain/backup'
import { deleteBodyEntry, listBody, saveBodyEntry } from './body'
import { readAll, restoreBackup } from './importExport'
import { PlatesDB, getSettings } from './schema'

let n = 0
const fresh = () => new PlatesDB(`body${n++}`)

describe('body log', () => {
  it('saves one entry per day and feeds bodyweight with the newest weight', async () => {
    const d = fresh()
    expect(await saveBodyEntry({ date: '2026-03-01', weightKg: 80 }, d)).toBe(true)
    expect((await getSettings(d)).bodyweightKg).toBe(80)
    await saveBodyEntry({ date: '2026-03-08', weightKg: 79, waistCm: 90 }, d)
    expect((await getSettings(d)).bodyweightKg).toBe(79)
    await saveBodyEntry({ date: '2026-02-01', weightKg: 85 }, d) // backfill does not win
    expect((await getSettings(d)).bodyweightKg).toBe(79)
    await saveBodyEntry({ date: '2026-03-08', weightKg: 78.5 }, d) // same day replaces
    expect(await d.body.count()).toBe(3)
    expect((await listBody(d))[0]).toEqual({ date: '2026-03-08', weightKg: 78.5 })
    expect((await getSettings(d)).bodyweightKg).toBe(78.5)
  })
  it('rejects empty or absurd entries', async () => {
    const d = fresh()
    expect(await saveBodyEntry({ date: '2026-03-01' }, d)).toBe(false)
    expect(await saveBodyEntry({ date: '2026-03-01', weightKg: 5 }, d)).toBe(false)
    expect(await d.body.count()).toBe(0)
  })
  it('deleting the newest weight falls back to the previous one, and keeps the setting when none is left', async () => {
    const d = fresh()
    await saveBodyEntry({ date: '2026-03-01', weightKg: 80 }, d)
    await saveBodyEntry({ date: '2026-03-08', weightKg: 79 }, d)
    expect(await deleteBodyEntry('2026-03-08', d)).toEqual({ date: '2026-03-08', weightKg: 79 })
    expect((await getSettings(d)).bodyweightKg).toBe(80)
    await deleteBodyEntry('2026-03-01', d)
    expect((await getSettings(d)).bodyweightKg).toBe(80)
  })
  it('round-trips through a backup, and old backups without a body log still restore', async () => {
    const d = fresh()
    await saveBodyEntry({ date: '2026-03-01', weightKg: 80, waistCm: 91, thighCm: 55 }, d)
    const text = encodeBackup(await readAll(d), 1)
    const other = fresh()
    await restoreBackup(decodeBackup(text), other)
    expect(await other.body.toArray()).toEqual(await d.body.toArray())
    const old = JSON.parse(text); delete old.body; old.version = 5
    await restoreBackup(decodeBackup(JSON.stringify(old)), other)
    expect(await other.body.count()).toBe(0)
    expect(() => decodeBackup(JSON.stringify({ ...JSON.parse(text), body: [{ date: '2026-01-01', weightKg: 'x' }] }))).toThrow(/damaged/)
  })
  it('upgrades a v5 database to v6 keeping its rows', async () => {
    const name = `body-up${n++}`
    const { default: Dexie } = await import('dexie')
    const old = new Dexie(name)
    old.version(5).stores({ exercises: 'id, name, *aliases', workouts: 'id, startedAt', sets: 'id, workoutId, exerciseId, completedAt, [exerciseId+completedAt]', templates: 'id', settings: 'id', unlocks: 'achievementId', draft: 'id', restDays: 'date', plan: 'date' })
    await old.table('workouts').put({ id: 'w', startedAt: 1, endedAt: 2, name: 'W', notes: '', source: 'app' })
    old.close()
    const d = new PlatesDB(name)
    expect(await d.workouts.count()).toBe(1)
    expect(await d.body.count()).toBe(0)
    await saveBodyEntry({ date: '2026-03-01', weightKg: 80 }, d)
    expect(await d.body.count()).toBe(1)
  })
  it('upgrades a v6 database to v7: old workouts have no exercise notes and a draft can take them', async () => {
    const name = `body-up${n++}`
    const { default: Dexie } = await import('dexie')
    const old = new Dexie(name)
    old.version(6).stores({ exercises: 'id, name, *aliases', workouts: 'id, startedAt', sets: 'id, workoutId, exerciseId, completedAt, [exerciseId+completedAt]', templates: 'id', settings: 'id', unlocks: 'achievementId', draft: 'id', restDays: 'date', plan: 'date', body: 'date' })
    await old.table('workouts').put({ id: 'w', startedAt: 1, endedAt: 2, name: 'W', notes: '', source: 'app' })
    await old.table('draft').put({ id: 'current', workout: { id: 'd', startedAt: 1, endedAt: 0, name: 'D', notes: '', source: 'app' }, sets: [] })
    old.close()
    const d = new PlatesDB(name)
    expect((await d.workouts.get('w'))?.exerciseNotes).toBeUndefined()
    const cur = (await d.draft.get('current'))!
    await d.draft.put({ ...cur, workout: { ...cur.workout, exerciseNotes: { e: 'seat 4' } } })
    expect((await d.draft.get('current'))?.workout.exerciseNotes).toEqual({ e: 'seat 4' })
    await d.workouts.update('w', { exerciseNotes: { e: 'x' } })
    expect((await d.workouts.get('w'))?.exerciseNotes).toEqual({ e: 'x' })
  })
})
