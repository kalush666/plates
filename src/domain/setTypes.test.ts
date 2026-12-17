import { describe, expect, it } from 'vitest'
import { encodeBackup, decodeBackup, toStrongCsv, type BackupData } from './backup'
import { parseWorkoutCsv } from './csv'
import { findPrs } from './pr'
import { addSet, setSetNote, setSetType, startDraft, toggleSetTag, updateSet } from './logger'
import { setNoteText, setTypeOf } from './setTypes'
import type { Workout, WorkoutSet } from './types'
import { setXp } from './xp'

const d0 = () => addSet(startDraft('w', 'Push', 1), 'bench', 's1')

describe('set types', () => {
  it('warm-up sets isWarmup; drop and failure keep it false; back to normal clears', () => {
    let d = setSetType(d0(), 's1', 'warmup')
    expect(d.sets[0]).toMatchObject({ isWarmup: true, setType: 'warmup' })
    d = setSetType(d, 's1', 'drop')
    expect(d.sets[0]).toMatchObject({ isWarmup: false, setType: 'drop' })
    d = setSetType(d, 's1', 'failure')
    expect(setTypeOf(d.sets[0])).toBe('failure')
    d = setSetType(d, 's1', 'normal')
    expect(setTypeOf(d.sets[0])).toBe('normal')
  })
  it('isWarmup wins over a stale setType, and a missing type is normal', () => {
    expect(setTypeOf({ isWarmup: true, setType: 'drop' })).toBe('warmup')
    expect(setTypeOf({ isWarmup: false })).toBe('normal')
    expect(setTypeOf({ isWarmup: false, setType: 'warmup' })).toBe('normal')
  })
  it('updateSet with isWarmup still works for old callers', () => {
    expect(setTypeOf(updateSet(d0(), 's1', { isWarmup: true }).sets[0])).toBe('warmup')
  })
  it('XP: warm-up 0, drop and failure sets earn full XP', () => {
    const s = { weightKg: 60, reps: 5 }
    expect(setXp({ ...s, isWarmup: true }, 'weighted')).toBe(0)
    expect(setXp({ ...s, isWarmup: false }, 'weighted')).toBe(13)
    const drop = setSetType(d0(), 's1', 'drop').sets[0]
    expect(setXp({ ...s, isWarmup: drop.isWarmup }, 'weighted')).toBe(13)
    const fail = setSetType(d0(), 's1', 'failure').sets[0]
    expect(setXp({ ...s, isWarmup: fail.isWarmup }, 'weighted')).toBe(13)
  })
})

describe('notes and tags', () => {
  it('toggles tags, keeps order, removes the field when empty', () => {
    let d = toggleSetTag(d0(), 's1', 'Pain')
    d = toggleSetTag(d, 's1', 'Hard')
    expect(d.sets[0].tags).toEqual(['Pain', 'Hard'])
    d = toggleSetTag(toggleSetTag(d, 's1', 'Pain'), 's1', 'Hard')
    expect('tags' in d.sets[0]).toBe(false)
  })
  it('sets, caps and clears the note', () => {
    let d = setSetNote(d0(), 's1', 'left shoulder pinched')
    expect(d.sets[0].note).toBe('left shoulder pinched')
    expect(setSetNote(d, 's1', 'x'.repeat(500)).sets[0].note).toHaveLength(200)
    d = setSetNote(d, 's1', '   ')
    expect('note' in d.sets[0]).toBe(false)
  })
  it('setNoteText joins tags and note', () => {
    expect(setNoteText({ tags: ['Pain'], note: ' sharp ' })).toBe('Pain · sharp')
    expect(setNoteText({})).toBe('')
  })
})

const w: Workout = { id: 'w1', startedAt: new Date(2026, 0, 5, 10).getTime(), endedAt: new Date(2026, 0, 5, 11).getTime(), name: 'Push', notes: '', source: 'app' }
const mk = (id: string, order: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id, workoutId: 'w1', exerciseId: 'bench', order, weightKg: 60, reps: 5, isWarmup: false, completedAt: 5, ...extra })

describe('CSV and backup', () => {
  it('exports W, D and F in Set Order and the note in Notes; normal sets are numbered without gaps', () => {
    const sets = [mk('a', 0, { isWarmup: true, setType: 'warmup' }), mk('b', 1), mk('c', 2, { setType: 'drop', note: 'light, fast' }), mk('d', 3, { setType: 'failure', tags: ['Grind'] }), mk('e', 4)]
    const lines = toStrongCsv([w], sets, [{ id: 'bench', name: 'Bench' }], 'kg').split('\n')
    const cols = lines.slice(1, 6).map((l) => l.split(',')[4])
    expect(cols).toEqual(['W', '1', 'D', 'F', '2'])
    expect(lines[3]).toContain('"light, fast"')
    expect(lines[4]).toContain('Grind')
  })
  it('exported CSV imports back with types and notes', () => {
    const sets = [mk('b', 0), mk('c', 1, { setType: 'drop', note: 'fast' }), mk('d', 2, { setType: 'failure' })]
    const back = parseWorkoutCsv(toStrongCsv([w], sets, [{ id: 'bench', name: 'Bench' }], 'kg'), 'kg').workouts[0].sets
    expect(back.map((s) => s.setType)).toEqual([undefined, 'drop', 'failure'])
    expect(back[1].note).toBe('fast')
    expect(back.every((s) => !s.isWarmup)).toBe(true)
  })
  it('backup round-trips setType, note and tags; bad values are rejected; a v3 file restores', () => {
    const data: BackupData = { exercises: [], workouts: [w], sets: [mk('c', 0, { setType: 'drop', note: 'x', tags: ['Pain'] })], templates: [], unlocks: [] }
    expect(decodeBackup(encodeBackup(data, 1)).sets[0]).toMatchObject({ setType: 'drop', note: 'x', tags: ['Pain'] })
    const bad = JSON.parse(encodeBackup(data, 1)); bad.sets[0].setType = 'nope'
    expect(() => decodeBackup(JSON.stringify(bad))).toThrow()
    const v3 = JSON.parse(encodeBackup(data, 1)); v3.version = 3; delete v3.sets[0].setType; delete v3.sets[0].note; delete v3.sets[0].tags
    expect(decodeBackup(JSON.stringify(v3)).sets).toHaveLength(1)
  })
  it('records skip warm-ups but count drop and failure sets', () => {
    const w0: Workout = { ...w, id: 'w0', startedAt: w.startedAt - 1e9 }
    const old = mk('old', 0, { workoutId: 'w0', weightKg: 50 })
    const fail = mk('f', 0, { setType: 'failure', weightKg: 70 })
    const warm = mk('wu', 1, { isWarmup: true, setType: 'warmup', weightKg: 100 })
    const pr = findPrs([w0, w], [old, fail, warm], new Map([['bench', { kind: 'weighted' as const }]]))
    expect(pr.sets.get('f')).toContain('heaviest')
    expect(pr.sets.has('wu')).toBe(false)
  })
})
