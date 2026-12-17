import { describe, expect, it } from 'vitest'
import { toStrongCsv } from './backup'
import { decodeBackup, encodeBackup } from './backup'
import {
  addSet, exerciseBlocks, groupOfExercise, linkWithNext, removeSet, restAfterSet, splitBefore, startDraft, toggleDone, unlinkExercise, draftFromSets, type DraftWorkout,
} from './logger'
import * as R from './routines'
import type { WorkoutSet } from './types'

/** Draft with exercises a, b, c in order, `n` sets each. */
const draft = (n = 2, ids = ['a', 'b', 'c']): DraftWorkout => {
  let d = startDraft('w', 'Push', 1)
  for (const e of ids) for (let i = 0; i < n; i++) d = addSet(d, e, `${e}${i + 1}`)
  return d
}
const groups = (d: DraftWorkout) => ['a', 'b', 'c'].map((e) => groupOfExercise(d, e))

describe('linking exercises in a draft', () => {
  it('links an exercise with the next one; the last exercise has nothing to link to', () => {
    const d = linkWithNext(draft(), 'a', 'g1')
    expect(groups(d)).toEqual(['g1', 'g1', undefined])
    expect(linkWithNext(draft(), 'c', 'g1')).toEqual(draft())
    expect(linkWithNext(draft(), 'zzz', 'g1')).toEqual(draft())
  })
  it('linking again extends the group into a circuit and keeps one id', () => {
    const d = linkWithNext(linkWithNext(draft(), 'a', 'g1'), 'b', 'g2')
    expect(groups(d)).toEqual(['g1', 'g1', 'g1'])
    expect(exerciseBlocks(d)).toEqual([{ groupId: 'g1', exerciseIds: ['a', 'b', 'c'] }])
  })
  it('joining two existing groups merges them', () => {
    let d = draft(1, ['a', 'b', 'c', 'd'])
    d = linkWithNext(linkWithNext(d, 'a', 'g1'), 'c', 'g2')
    d = linkWithNext(d, 'b', 'g3')
    expect(['a', 'b', 'c', 'd'].map((e) => groupOfExercise(d, e))).toEqual(['g1', 'g1', 'g1', 'g1'])
  })
  it('unlink takes one out; a group left with one exercise dissolves', () => {
    const three = linkWithNext(linkWithNext(draft(), 'a', 'g1'), 'b', 'g2')
    expect(groups(unlinkExercise(three, 'c'))).toEqual(['g1', 'g1', undefined])
    expect(groups(unlinkExercise(linkWithNext(draft(), 'a', 'g1'), 'b'))).toEqual([undefined, undefined, undefined])
    // taking the middle one out of a circuit leaves a and c apart, so both dissolve
    expect(groups(unlinkExercise(three, 'b'))).toEqual([undefined, undefined, undefined])
  })
  it('splitting before an exercise cuts the run there; singles dissolve', () => {
    const three = linkWithNext(linkWithNext(draft(), 'a', 'g1'), 'b', 'g2')
    const bc = splitBefore(three, 'b', 'g9')
    expect(groups(bc)).toEqual([undefined, 'g9', 'g9']) // a alone dissolves, b+c stay together
    expect(groups(splitBefore(three, 'c', 'g9'))).toEqual(['g1', 'g1', undefined])
    expect(groups(splitBefore(linkWithNext(draft(), 'a', 'g1'), 'b', 'g9'))).toEqual([undefined, undefined, undefined])
    expect(splitBefore(draft(), 'a', 'g9')).toEqual(draft())
  })
  it('removing the last set of an exercise dissolves a group of two', () => {
    let d = linkWithNext(draft(1), 'a', 'g1')
    d = removeSet(d, 'b1')
    expect(groups(d)).toEqual([undefined, undefined, undefined])
  })
  it('new sets of a grouped exercise join its group; blocks follow workout order', () => {
    const d = addSet(linkWithNext(draft(), 'a', 'g1'), 'a', 'a3')
    expect(d.sets.find((s) => s.id === 'a3')?.groupId).toBe('g1')
    expect(exerciseBlocks(d).map((b) => b.exerciseIds)).toEqual([['a', 'b'], ['c']])
  })
})

describe('rest only after the last exercise of the round', () => {
  const done = (d: DraftWorkout, id: string) => toggleDone(d, id, 5)
  it('ungrouped sets always start rest', () => {
    expect(restAfterSet(done(draft(), 'a1'), 'a1')).toBe(true)
  })
  it('in a superset the first exercise has no rest, the last does', () => {
    let d = linkWithNext(draft(), 'a', 'g1')
    d = done(d, 'a1')
    expect(restAfterSet(d, 'a1')).toBe(false)
    d = done(d, 'b1')
    expect(restAfterSet(d, 'b1')).toBe(true)
    d = done(d, 'a2')
    expect(restAfterSet(d, 'a2')).toBe(false)
  })
  it('a circuit rests only after its last exercise; a set with nothing pending after it rests', () => {
    let d = linkWithNext(linkWithNext(draft(1), 'a', 'g1'), 'b', 'g1')
    d = done(done(d, 'a1'), 'b1')
    expect(restAfterSet(d, 'b1')).toBe(false) // c still pending
    d = done(d, 'c1')
    expect(restAfterSet(d, 'c1')).toBe(true)
    // uneven: a has 3 sets, b only 2; the third a set has no partner left
    let u = linkWithNext(addSet(draft(2, ['a', 'b']), 'a', 'a3'), 'a', 'g1')
    u = ['a1', 'b1', 'a2', 'b2'].reduce(done, u)
    expect(restAfterSet(done(u, 'a3'), 'a3')).toBe(true)
  })
  it('a set in the middle that is the last pending one still rests', () => {
    let d = linkWithNext(draft(1, ['a', 'b']), 'a', 'g1')
    d = done(done(d, 'b1'), 'a1')
    expect(restAfterSet(d, 'a1')).toBe(true) // b is already done
  })
})

describe('routines', () => {
  const r = () => ({ ...R.newRoutine('r', 'Push'), exercises: ['a', 'b', 'c'].map((exerciseId) => ({ exerciseId, targetSets: 2, targetReps: 8 })) })
  it('link, unlink, move and remove keep groups to neighbouring runs of two or more', () => {
    const linked = R.linkWithNext(r(), 'a', 'g1')
    expect(linked.exercises.map((e) => e.groupId)).toEqual(['g1', 'g1', undefined])
    expect(R.moveExercise(linked, 'b', 1).exercises.map((e) => e.groupId)).toEqual([undefined, undefined, undefined]) // order a c b: a alone
    expect(R.moveExercise(R.linkWithNext(linked, 'b', 'g2'), 'c', -1).exercises.map((e) => e.exerciseId)).toEqual(['a', 'c', 'b'])
    expect(R.removeExercise(linked, 'b').exercises.map((e) => e.groupId)).toEqual([undefined, undefined])
    expect(R.unlinkExercise(linked, 'a').exercises.map((e) => e.groupId)).toEqual([undefined, undefined, undefined])
  })
  it('starting a routine copies groups onto the sets, and saving a workout as a routine brings them back', () => {
    const linked = R.linkWithNext(r(), 'a', 'g1')
    const d = R.draftFromRoutine(linked, 'w', 1, (() => { let n = 0; return () => `s${n++}` })(), new Map())
    expect(groups(d)).toEqual(['g1', 'g1', undefined])
    const back = R.routineFromSets('r2', 'Push', d.sets)
    expect(back.exercises.map((e) => e.groupId)).toEqual(['g1', 'g1', undefined])
  })
  it('repeating a workout keeps its supersets', () => {
    const d0 = linkWithNext(draft(), 'a', 'g1')
    let n = 0
    const d = draftFromSets('w2', 'Again', 2, d0.sets.map((s) => ({ ...s, completedAt: 3 })), () => `n${n++}`)
    expect(groups(d)).toEqual(['g1', 'g1', undefined])
  })
})

describe('export and backup', () => {
  const w = { id: 'w1', startedAt: 1_700_000_000_000, endedAt: 1_700_003_600_000, name: 'Push', notes: '', source: 'app' as const }
  const mk = (id: string, ex: string, groupId?: string): WorkoutSet => ({ id, workoutId: 'w1', exerciseId: ex, order: 0, weightKg: 50, reps: 5, isWarmup: false, completedAt: 5, ...(groupId ? { groupId } : {}) })
  it('Strong CSV ignores supersets', () => {
    const names = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]
    expect(toStrongCsv([w], [mk('1', 'a', 'g'), mk('2', 'b', 'g')], names, 'kg')).toBe(toStrongCsv([w], [mk('1', 'a'), mk('2', 'b')], names, 'kg'))
  })
  it('backup round-trips groupId on sets and routine entries, rejects a non-string one, and v4 files restore', () => {
    const data = { exercises: [], workouts: [w], sets: [mk('1', 'a', 'g')], templates: [{ id: 't', name: 'T', exercises: [{ exerciseId: 'a', targetSets: 3, targetReps: 8, groupId: 'g' }] }], unlocks: [] }
    const back = decodeBackup(encodeBackup(data, 1))
    expect(back.sets[0].groupId).toBe('g')
    expect(back.templates[0].exercises[0].groupId).toBe('g')
    const bad = JSON.parse(encodeBackup(data, 1)); bad.sets[0].groupId = 5
    expect(() => decodeBackup(JSON.stringify(bad))).toThrow()
    const v4 = JSON.parse(encodeBackup({ ...data, sets: [mk('1', 'a')], templates: [] }, 1)); v4.version = 4
    expect(decodeBackup(JSON.stringify(v4)).sets).toHaveLength(1)
  })
})
