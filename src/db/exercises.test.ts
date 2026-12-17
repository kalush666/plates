import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { decodeBackup, encodeBackup } from '../domain/backup'
import { setExerciseRest } from './exercises'
import { readAll, restoreBackup } from './importExport'
import { PlatesDB, saveSettings, getSettings } from './schema'

const bench = { id: 'bench', name: 'Bench', muscleGroups: ['chest'], equipment: 'barbell', kind: 'weighted' as const, isCustom: false, aliases: [] }

describe('setExerciseRest', () => {
  it('sets and clears the exercise rest time', async () => {
    const d = new PlatesDB('rest-1')
    await d.exercises.put(bench)
    await setExerciseRest('bench', 180, d)
    expect((await d.exercises.get('bench'))?.restSec).toBe(180)
    await setExerciseRest('bench', undefined, d)
    expect('restSec' in (await d.exercises.get('bench'))!).toBe(false)
    await setExerciseRest('missing', 60, d) // no such exercise: nothing happens
    expect(await d.exercises.count()).toBe(1)
  })
})

describe('schema v3 migration', () => {
  it('opens a v2 database with its data intact and accepts the new fields', async () => {
    const old = new Dexie('mig-v2')
    old.version(1).stores({
      exercises: 'id, name, *aliases', workouts: 'id, startedAt', sets: 'id, workoutId, exerciseId, completedAt, [exerciseId+completedAt]',
      templates: 'id', settings: 'id', unlocks: 'achievementId', draft: 'id',
    })
    old.version(2).stores({ restDays: 'date', plan: 'date' })
    await old.table('exercises').put(bench)
    await old.table('settings').put({ id: 'main', unit: 'lb', weeklyGoal: 5, restDefaultSec: 75 })
    await old.table('restDays').put({ date: '2026-12-01' })
    old.close()

    const d = new PlatesDB('mig-v2')
    expect(await d.exercises.get('bench')).toEqual(bench)
    expect(await getSettings(d)).toMatchObject({ unit: 'lb', weeklyGoal: 5, restDefaultSec: 75 })
    expect((await d.restDays.toArray()).map((r) => r.date)).toEqual(['2026-12-01'])
    await setExerciseRest('bench', 120, d)
    await saveSettings({ showRpe: true, plateKit: { kg: { bar: 15, plates: [10, 5] } } }, d)
    expect((await d.exercises.get('bench'))?.restSec).toBe(120)
    expect((await getSettings(d)).showRpe).toBe(true)
    expect(d.verno).toBe(3)
  })
})

describe('backup with the new fields', () => {
  it('round-trips restSec, showRpe and plateKit through export, decode and restore', async () => {
    const d = new PlatesDB('rest-backup')
    await d.exercises.put({ ...bench, restSec: 150 })
    await saveSettings({ showRpe: true, plateKit: { lb: { bar: 35, plates: [45, 25] } } }, d)
    const text = encodeBackup(await readAll(d), 1)
    const data = decodeBackup(text)
    expect(data.exercises[0].restSec).toBe(150)
    const other = new PlatesDB('rest-backup-2')
    await restoreBackup(data, other)
    expect((await other.exercises.get('bench'))?.restSec).toBe(150)
    expect(await getSettings(other)).toMatchObject({ showRpe: true, plateKit: { lb: { bar: 35, plates: [45, 25] } } })
  })
  it('a version 2 file still restores, and a bad restSec is rejected', () => {
    const v2 = JSON.stringify({ app: 'plates', version: 2, exercises: [bench], workouts: [], sets: [], templates: [], unlocks: [] })
    expect(decodeBackup(v2).exercises).toHaveLength(1)
    const bad = JSON.stringify({ app: 'plates', version: 3, exercises: [{ ...bench, restSec: 'long' }], workouts: [], sets: [], templates: [], unlocks: [] })
    expect(() => decodeBackup(bad)).toThrow()
  })
})
