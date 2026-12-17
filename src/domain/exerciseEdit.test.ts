import { describe, expect, it } from 'vitest'
import { decodeBackup, encodeBackup, toStrongCsv } from './backup'
import { canMoveExercise, canSwapExercise, exerciseNote, moveExercise, setExerciseNote, swapExercise } from './exerciseEdit'
import { addSet, exerciseBlocks, exerciseOrder, finalize, groupOfExercise, linkWithNext, restAfterSet, setsFor, startDraft, toggleDone, type DraftWorkout } from './logger'

const draft = (n = 2, ids = ['a', 'b', 'c']): DraftWorkout => {
  let d = startDraft('w', 'Push', 1)
  for (const e of ids) for (let i = 0; i < n; i++) d = addSet(d, e, `${e}${i + 1}`)
  return d
}

describe('moveExercise', () => {
  it('moves one place and renumbers so the order sticks', () => {
    const d = moveExercise(draft(), 'a', 'down')
    expect(exerciseOrder(d)).toEqual(['b', 'a', 'c'])
    expect(new Set(d.sets.map((s) => s.order)).size).toBe(6)
    expect(exerciseOrder(moveExercise(d, 'c', 'up'))).toEqual(['b', 'c', 'a'])
    // sets keep their order inside the exercise, and a later addSet lands at the end of its exercise's sets
    expect(setsFor(d, 'a').map((s) => s.id)).toEqual(['a1', 'a2'])
  })
  it('is a no-op at the ends', () => {
    const d = draft()
    expect(canMoveExercise(d, 'a', 'up')).toBe(false)
    expect(canMoveExercise(d, 'c', 'down')).toBe(false)
    expect(moveExercise(d, 'a', 'up')).toBe(d)
    expect(moveExercise(d, 'zzz', 'down')).toBe(d)
  })
  it('moves a superset block together', () => {
    const d = linkWithNext(draft(1, ['a', 'b', 'c', 'd']), 'b', 'g')
    const down = moveExercise(d, 'c', 'down')
    expect(exerciseOrder(down)).toEqual(['a', 'd', 'b', 'c'])
    expect(groupOfExercise(down, 'b')).toBe('g')
    expect(groupOfExercise(down, 'c')).toBe('g')
    expect(exerciseBlocks(down).map((b) => b.exerciseIds)).toEqual([['a'], ['d'], ['b', 'c']])
    expect(exerciseOrder(moveExercise(down, 'b', 'up'))).toEqual(['a', 'b', 'c', 'd'])
    // a single exercise moving past a block jumps the whole block
    expect(exerciseOrder(moveExercise(d, 'a', 'down'))).toEqual(['b', 'c', 'a', 'd'])
  })
  it('rest after the round still follows the new order', () => {
    let d = moveExercise(linkWithNext(draft(1, ['a', 'b', 'c']), 'a', 'g'), 'c', 'up')
    expect(exerciseOrder(d)).toEqual(['c', 'a', 'b'])
    d = toggleDone(d, 'a1', 5)
    expect(restAfterSet(d, 'a1')).toBe(false)
    d = toggleDone(d, 'b1', 6)
    expect(restAfterSet(d, 'b1')).toBe(true)
  })
})

describe('swapExercise', () => {
  const seeds = [{ weightKg: 40, reps: 10 }, { weightKg: 42.5, reps: 8 }, { weightKg: 45, reps: 6 }]
  it('moves every set when none is done and pre-fills from the last session', () => {
    const d = swapExercise(draft(3), 'b', 'x', seeds)
    expect(exerciseOrder(d)).toEqual(['a', 'x', 'c'])
    expect(setsFor(d, 'x').map((s) => [s.weightKg, s.reps])).toEqual([[40, 10], [42.5, 8], [45, 6]])
    expect(setsFor(d, 'b')).toHaveLength(0)
  })
  it('keeps done sets under the original exercise and moves the open ones', () => {
    const base = toggleDone(draft(3), 'b1', 9)
    const d = swapExercise(base, 'b', 'x', seeds)
    expect(exerciseOrder(d)).toEqual(['a', 'b', 'x', 'c'])
    expect(setsFor(d, 'b').map((s) => s.id)).toEqual(['b1'])
    expect(setsFor(d, 'b')[0].completedAt).toBe(9)
    // the open sets are set 2 and 3 of the old exercise: they take the new exercise's sets 2 and 3
    expect(setsFor(d, 'x').map((s) => [s.weightKg, s.reps])).toEqual([[42.5, 8], [45, 6]])
    // finishing keeps only the done set, under b
    const f = finalize(toggleDone(d, 'b2', 10), 11)!
    expect(f.sets.map((s) => s.exerciseId).sort()).toEqual(['b', 'x'])
  })
  it('uses the last seed for extra sets, and 0 kg with no history', () => {
    expect(setsFor(swapExercise(draft(3), 'b', 'x', [{ weightKg: 20, reps: 12 }]), 'x').map((s) => s.weightKg)).toEqual([20, 20, 20])
    const bare = swapExercise(draft(2), 'b', 'x')
    expect(setsFor(bare, 'x').map((s) => [s.weightKg, s.reps])).toEqual([[0, 8], [0, 8]])
  })
  it('keeps the superset group intact', () => {
    const d = swapExercise(linkWithNext(draft(), 'a', 'g'), 'a', 'x', seeds)
    expect(groupOfExercise(d, 'x')).toBe('g')
    expect(exerciseBlocks(d)[0]).toEqual({ groupId: 'g', exerciseIds: ['x', 'b'] })
    // with a done set the group holds both, and rest only comes after the last exercise of the round
    let e = swapExercise(toggleDone(linkWithNext(draft(), 'a', 'g'), 'a1', 3), 'a', 'x', seeds)
    expect(exerciseBlocks(e)[0].exerciseIds).toEqual(['a', 'x', 'b'])
    e = toggleDone(e, 'a2', 4)
    expect(restAfterSet(e, 'a2')).toBe(false)
  })
  it('moves the rep target, refuses a target already in the workout and a swap with nothing open', () => {
    const d: DraftWorkout = { ...draft(), targets: { b: { min: 8, max: 12 } } }
    expect(swapExercise(d, 'b', 'x').targets).toEqual({ x: { min: 8, max: 12 } })
    expect(swapExercise(d, 'b', 'c')).toBe(d)
    expect(swapExercise(d, 'b', 'b')).toBe(d)
    const done = toggleDone(toggleDone(draft(), 'b1', 1), 'b2', 1)
    expect(canSwapExercise(done, 'b')).toBe(false)
    expect(swapExercise(done, 'b', 'x')).toBe(done)
  })
  it('does not change XP-relevant data of done sets', () => {
    const base = toggleDone(draft(2), 'b1', 9)
    const d = swapExercise(base, 'b', 'x', seeds)
    expect(d.sets.find((s) => s.id === 'b1')).toEqual(base.sets.find((s) => s.id === 'b1'))
  })
})

describe('exercise notes', () => {
  it('sets, caps and clears a note', () => {
    let d = setExerciseNote(draft(), 'a', 'seat 4 ')
    expect(exerciseNote(d, 'a')).toBe('seat 4 ')
    d = setExerciseNote(d, 'b', 'x'.repeat(300))
    expect(exerciseNote(d, 'b')).toHaveLength(200)
    d = setExerciseNote(setExerciseNote(d, 'a', '  '), 'b', '')
    expect(d.workout.exerciseNotes).toBeUndefined()
  })
  it('swapping away every set drops the note; keeping a done set keeps it', () => {
    const noted = setExerciseNote(draft(), 'b', 'cable high')
    expect(exerciseNote(swapExercise(noted, 'b', 'x'), 'b')).toBe('')
    expect(exerciseNote(swapExercise(toggleDone(noted, 'b1', 3), 'b', 'x'), 'b')).toBe('cable high')
  })
  it('finish keeps notes only for exercises that have a done set', () => {
    const d = toggleDone(setExerciseNote(setExerciseNote(draft(), 'a', 'keep'), 'c', 'gone'), 'a1', 3)
    expect(finalize(d, 9)!.workout.exerciseNotes).toEqual({ a: 'keep' })
    expect(finalize(toggleDone(draft(), 'a1', 3), 9)!.workout.exerciseNotes).toBeUndefined()
  })
  it('survives backup, old files restore without notes, and the CSV notes column stays in the Strong layout', () => {
    const f = finalize(toggleDone(toggleDone(setExerciseNote(draft(2, ['a']), 'a', 'seat, 4'), 'a1', 3), 'a2', 4), 9)!
    const data = { exercises: [], workouts: [f.workout], sets: f.sets, templates: [], unlocks: [] }
    expect(decodeBackup(encodeBackup(data, 1)).workouts[0].exerciseNotes).toEqual({ a: 'seat, 4' })
    expect(() => decodeBackup(encodeBackup({ ...data, workouts: [{ ...f.workout, exerciseNotes: { a: 5 as unknown as string } }] }, 1))).toThrow(/damaged/)
    const csv = toStrongCsv([f.workout], f.sets, [{ id: 'a', name: 'Bench' }], 'kg').trim().split('\n')
    expect(csv).toHaveLength(3)
    expect(csv[1]).toContain('"seat, 4"')
    expect(csv[2]).not.toContain('seat')
    expect(csv[1].split(',').length).toBe(csv[2].split(',').length + 1) // the quoted comma is the only difference
  })
})
