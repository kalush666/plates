import { describe, expect, it } from 'vitest'
import hevyCsv from '../../fixtures/hevy-sample.csv?raw'
import strongCsv from '../../fixtures/strong-sample.csv?raw'
import { BACKUP_VERSION, BackupError, decodeBackup, encodeBackup, slimBackup, toStrongCsv, type BackupData } from './backup'
import { CsvError, parseCsv, parseDate, parseDuration, parseWorkoutCsv } from './csv'
import { buildImport, findExercise, matchNames } from './importer'
import { SEED_EXERCISES } from './seedExercises'
import type { Exercise } from './types'

const fixture = (n: string) => (n.startsWith('strong') ? strongCsv : hevyCsv)
const at = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime()

describe('parseCsv', () => {
  it('handles quotes, commas, doubled quotes, newlines in fields, CRLF and BOM', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n"two\nlines",z\r\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['two\nlines', 'z']])
  })
  it('keeps empty fields, drops blank lines', () => {
    expect(parseCsv('a,,c\n\n,,\nd,e,f')).toEqual([['a', '', 'c'], ['d', 'e', 'f']])
  })
})

describe('parseDuration', () => {
  it.each([['1h 5m', 3900], ['45m', 2700], ['1h', 3600], ['1h 5m 30s', 3930], ['1:05:00', 3900], ['65:00', 3900], ['3900', 3900], ['90s', 90]])('%s', (s, v) => {
    expect(parseDuration(s)).toBe(v)
  })
  it('unreadable is undefined', () => { expect(parseDuration('')).toBeUndefined(); expect(parseDuration('soon')).toBeUndefined() })
})

describe('parseDate', () => {
  it('Strong, Hevy and ISO with zone', () => {
    expect(parseDate('2024-03-05 18:30:12')).toBe(at(2024, 3, 5, 18, 30, 12))
    expect(parseDate('5 Mar 2024, 18:30')).toBe(at(2024, 3, 5, 18, 30))
    expect(parseDate('2024-03-05T18:30:00Z')).toBe(Date.UTC(2024, 2, 5, 18, 30))
    expect(Number.isNaN(parseDate('yesterday'))).toBe(true)
  })
})

describe('Strong CSV', () => {
  const r = parseWorkoutCsv(fixture('strong-sample.csv'), 'lb')
  it('groups into workouts by date and name, with duration and notes', () => {
    expect(r.format).toBe('strong')
    expect(r.workouts.map((w) => w.name)).toEqual(['Push day', 'Legs, heavy', 'Push day'])
    expect(r.workouts[0].endedAt - r.workouts[0].startedAt).toBe(65 * 60000)
    expect(r.workouts[0].notes).toBe('Felt strong, slept well')
    expect(r.workouts[0].id).not.toBe(r.workouts[2].id)
  })
  it('converts lb to kg, flags warm-ups, reads RPE, skips cardio rows', () => {
    const [w] = r.workouts
    expect(w.sets[0]).toMatchObject({ exerciseName: 'Bench Press (Barbell)', isWarmup: true, reps: 8 })
    expect(w.sets[1].weightKg).toBeCloseTo(61.24, 2)
    expect(w.sets[2].rpe).toBe(8.5)
    expect(r.skippedRows).toBe(1) // treadmill
  })
  it('weights are taken as kg when told so; assisted negatives become positive assist', () => {
    const kgRun = parseWorkoutCsv(fixture('strong-sample.csv'), 'kg')
    expect(kgRun.workouts[0].sets[1].weightKg).toBe(135)
    expect(kgRun.workouts[1].sets[2].weightKg).toBe(40)
  })
  it('reordered columns and extra columns', () => {
    const text = 'Reps,Extra,Exercise Name,Date,Weight,Workout Name\n5,x,Squat,2024-01-02 10:00:00,100,Legs\n'
    const [w] = parseWorkoutCsv(text).workouts
    expect(w.sets[0]).toMatchObject({ exerciseName: 'Squat', weightKg: 100, reps: 5 })
    expect(w.startedAt).toBe(at(2024, 1, 2, 10))
  })
  it('weight header naming the unit wins', () => {
    const text = 'Date,Workout Name,Exercise Name,Weight (kg),Reps\n2024-01-02 10:00:00,A,Squat,100,5\n'
    expect(parseWorkoutCsv(text, 'lb').workouts[0].sets[0].weightKg).toBe(100)
  })
})

describe('Hevy CSV', () => {
  const r = parseWorkoutCsv(fixture('hevy-sample.csv'))
  it('reads kg, set types, quoted commas and end time', () => {
    expect(r.format).toBe('hevy')
    expect(r.workouts).toHaveLength(2)
    const [w] = r.workouts
    expect(w.notes).toBe('Heavy, but good')
    expect(w.endedAt - w.startedAt).toBe(55 * 60000)
    expect(w.sets[0]).toMatchObject({ isWarmup: true, weightKg: 60 })
    expect(w.sets[2].rpe).toBe(8.5)
    expect(r.skippedRows).toBe(1) // outdoor run has no reps
  })
  it('weight_lbs header converts', () => {
    const text = 'title,start_time,end_time,exercise_title,set_type,weight_lbs,reps\nA,"5 Mar 2024, 10:00","5 Mar 2024, 11:00",Squat,normal,225,5\n'
    expect(parseWorkoutCsv(text).workouts[0].sets[0].weightKg).toBeCloseTo(102.06, 2)
  })
})

describe('bad input', () => {
  it('rejects non-workout CSVs', () => {
    expect(() => parseWorkoutCsv('name,age\nA,3\n')).toThrow(CsvError)
    expect(() => parseWorkoutCsv('')).toThrow(CsvError)
  })
  it('rejects a file with no readable sets', () => {
    expect(() => parseWorkoutCsv('Date,Exercise Name,Reps\nnope,Squat,5\n')).toThrow(/No readable sets/)
  })
})

const lib: Exercise[] = SEED_EXERCISES
describe('matching and import plan', () => {
  const strong = parseWorkoutCsv(fixture('strong-sample.csv'), 'lb').workouts
  const matches = matchNames(strong, lib)
  const byName = (n: string) => matches.find((m) => m.name === n)!

  it('matches names, aliases and "(Equipment)" suffixes; flags unknowns', () => {
    expect(byName('Bench Press (Barbell)').exerciseId).toBe('ex-bench-press')
    expect(byName('Assisted Pull Up (Machine)').exerciseId).toBe('ex-assisted-pull-up')
    expect(byName('Sled Push').exerciseId).toBeUndefined()
    expect(findExercise('OHP', lib)?.name).toBe('Overhead press')
  })
  it('suggests close library entries for unknown names', () => {
    const m = matchNames(parseWorkoutCsv(fixture('hevy-sample.csv')).workouts, lib).find((x) => x.name.startsWith('Hyper'))!
    expect(m.exerciseId).toBeUndefined()
    expect(Array.isArray(m.suggestions)).toBe(true)
  })
  it('create (default), map as alias, and skip', () => {
    let n = 0
    const newId = () => `id${n++}`
    const create = buildImport(strong, matches, new Map(), new Set(), newId)
    expect(create.newExercises.map((e) => e.name)).toEqual(['Sled Push'])
    expect(create.newExercises[0]).toMatchObject({ isCustom: true, kind: 'weighted' })
    expect(create.sets).toHaveLength(10) // 11 rows, minus the treadmill row
    const map = buildImport(strong, matches, new Map([[byName('Sled Push').key, { kind: 'map' as const, exerciseId: 'ex-deadlift' }]]), new Set(), newId)
    expect(map.aliasAdds).toEqual([{ exerciseId: 'ex-deadlift', alias: 'Sled Push' }])
    expect(map.newExercises).toHaveLength(0)
    const skip = buildImport(strong, matches, new Map([[byName('Sled Push').key, { kind: 'skip' as const }]]), new Set(), newId)
    expect(skip.skippedSets).toBe(1)
    expect(skip.sets).toHaveLength(create.sets.length - 1)
  })
  it('importing the same workouts twice adds nothing', () => {
    const first = buildImport(strong, matches, new Map(), new Set())
    const again = buildImport(strong, matches, new Map(), new Set(first.workouts.map((w) => w.id)))
    expect(again.workouts).toHaveLength(0)
    expect(again.alreadyImported).toBe(first.workouts.length)
  })
  it('imported sets are done, ordered and attached to their workout', () => {
    const p = buildImport(strong, matches, new Map(), new Set())
    expect(p.sets.every((s) => s.completedAt > 0 && p.workouts.some((w) => w.id === s.workoutId))).toBe(true)
    expect(new Set(p.sets.map((s) => s.id)).size).toBe(p.sets.length)
  })
})

describe('backup', () => {
  const data: BackupData = {
    exercises: lib.slice(0, 3),
    workouts: [{ id: 'w', startedAt: 1, endedAt: 2, name: 'W', notes: '', source: 'app' }],
    sets: [{ id: 's', workoutId: 'w', exerciseId: 'ex-bench-press', order: 0, weightKg: 60, reps: 5, isWarmup: false, completedAt: 1 }],
    templates: [], unlocks: [{ achievementId: 'first-workout', unlockedAt: 5 }],
    settings: { unit: 'kg', weeklyGoal: 4, restDefaultSec: 120, bodyweightKg: 80 },
  }
  it('round trips', () => { expect(decodeBackup(encodeBackup(data, 99))).toEqual(data) })
  it('settings are optional', () => {
    const { settings: _s, ...rest } = data
    expect(decodeBackup(encodeBackup(rest, 1)).settings).toBeUndefined()
  })
  it('rejects a newer version', () => {
    const newer = JSON.stringify({ ...JSON.parse(encodeBackup(data, 1)), version: BACKUP_VERSION + 1 })
    expect(() => decodeBackup(newer)).toThrow(/newer version/)
  })
  it.each([
    ['not json', 'nope'], ['wrong app', '{"app":"x","version":1}'], ['array', '[]'],
    ['missing tables', '{"app":"plates","version":1}'],
  ])('rejects %s', (_n, text) => { expect(() => decodeBackup(text)).toThrow(BackupError) })
  it('rejects malformed rows and orphan sets', () => {
    const bad = (mut: (o: Record<string, unknown>) => void) => { const o = JSON.parse(encodeBackup(data, 1)); mut(o); return JSON.stringify(o) }
    expect(() => decodeBackup(bad((o) => { (o.sets as { reps: unknown }[])[0].reps = 'five' }))).toThrow(BackupError)
    expect(() => decodeBackup(bad((o) => { (o.sets as { workoutId: string }[])[0].workoutId = 'gone' }))).toThrow(/without a workout/)
    expect(() => decodeBackup(bad((o) => { o.settings = { unit: 'stone' } }))).toThrow(BackupError)
  })
})

describe('Strong CSV export', () => {
  const w = { id: 'w', startedAt: at(2024, 3, 4, 18, 30, 12), endedAt: at(2024, 3, 4, 19, 35, 12), name: 'Legs, heavy', notes: 'say "hi"', source: 'app' as const }
  const sets = [
    { id: '1', workoutId: 'w', exerciseId: 'ex-squat', order: 0, weightKg: 60, reps: 8, isWarmup: true, completedAt: 1 },
    { id: '2', workoutId: 'w', exerciseId: 'ex-squat', order: 1, weightKg: 100, reps: 5, isWarmup: false, completedAt: 2, rpe: 8 },
    { id: '3', workoutId: 'w', exerciseId: 'ex-squat', order: 2, weightKg: 100, reps: 5, isWarmup: false, completedAt: 3 },
  ]
  const csv = toStrongCsv([w], sets, lib, 'kg')
  it('uses Strong columns, W for warm-ups and numbers working sets per exercise', () => {
    const rows = parseCsv(csv)
    expect(rows[0].join(',')).toBe('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE')
    expect(rows.slice(1).map((r) => r[4])).toEqual(['W', '1', '2'])
    expect(rows[1].slice(0, 4)).toEqual(['2024-03-04 18:30:12', 'Legs, heavy', '1h 5m', 'Squat'])
    expect(rows[1][10]).toBe('say "hi"')
  })
  it('round-trips through the importer', () => {
    const back = parseWorkoutCsv(csv, 'kg').workouts[0]
    expect(back.startedAt).toBe(w.startedAt)
    expect(back.endedAt).toBe(w.endedAt)
    expect(back.sets.map((s) => [s.weightKg, s.reps, s.isWarmup, s.rpe])).toEqual([[60, 8, true, undefined], [100, 5, false, 8], [100, 5, false, undefined]])
  })
  it('exports in pounds when asked', () => {
    expect(parseCsv(toStrongCsv([w], sets, lib, 'lb'))[2][5]).toBe('220.5')
  })
})

describe('slimBackup', () => {
  const lib = SEED_EXERCISES.slice(0, 3)
  const empty = { workouts: [], sets: [], templates: [], unlocks: [] }
  it('drops untouched bundled exercises, keeps custom ones and records only the user changes', () => {
    const custom: Exercise = { id: 'c', name: 'Mine', muscleGroups: ['abs'], equipment: 'other', kind: 'weighted', isCustom: true, aliases: [] }
    const slim = slimBackup({ ...empty, exercises: [lib[0], { ...lib[1], restSec: 45 }, { ...lib[2], aliases: [...lib[2].aliases, 'x'] }, custom] }, lib)
    expect(slim.exercises).toEqual([custom])
    expect(slim.exerciseTweaks).toEqual([{ id: lib[1].id, restSec: 45 }, { id: lib[2].id, aliases: [...lib[2].aliases, 'x'] }])
  })
  it('keeps a bundled exercise in full when the app does not ship it or its core fields changed', () => {
    const renamed = { ...lib[0], name: 'Renamed' }
    const gone = { ...lib[1], id: 'fed-gone' }
    expect(slimBackup({ ...empty, exercises: [renamed, gone] }, lib).exercises).toEqual([renamed, gone])
  })
  it('round trips through the file', () => {
    const data = slimBackup({ ...empty, exercises: [{ ...lib[0], restSec: 30 }] }, lib)
    expect(decodeBackup(encodeBackup(data, 1)).exerciseTweaks).toEqual([{ id: lib[0].id, restSec: 30 }])
  })
})
