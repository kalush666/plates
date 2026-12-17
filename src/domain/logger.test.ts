import { describe, expect, it } from 'vitest'
import { addSet, draftFromSets, exerciseOrder, finalize, removeSet, seedFromHistory, startDraft, step, toggleDone, updateSet } from './logger'
import type { WorkoutSet } from './types'

const d0 = () => startDraft('w1', 'Push', 1000)

describe('addSet pre-fill', () => {
  it('uses defaults with no history', () => {
    const d = addSet(d0(), 'bench', 's1')
    expect(d.sets[0]).toMatchObject({ weightKg: 0, reps: 8, completedAt: 0 })
  })
  it('first set uses last-session numbers', () => {
    const d = addSet(d0(), 'bench', 's1', { weightKg: 60, reps: 5 })
    expect(d.sets[0]).toMatchObject({ weightKg: 60, reps: 5 })
  })
  it('later sets copy the previous set, ignoring history', () => {
    let d = addSet(d0(), 'bench', 's1', { weightKg: 60, reps: 5 })
    d = updateSet(d, 's1', { weightKg: 65, reps: 6 })
    d = addSet(d, 'bench', 's2', { weightKg: 1, reps: 1 })
    expect(d.sets[1]).toMatchObject({ weightKg: 65, reps: 6 })
  })
  it('keeps exercises in insertion order', () => {
    let d = addSet(d0(), 'squat', 's1')
    d = addSet(d, 'bench', 's2')
    d = addSet(d, 'squat', 's3')
    expect(exerciseOrder(d)).toEqual(['squat', 'bench'])
  })
})

describe('done / remove / finalize', () => {
  it('toggles done on and off', () => {
    let d = addSet(d0(), 'bench', 's1')
    d = toggleDone(d, 's1', 5000)
    expect(d.sets[0].completedAt).toBe(5000)
    d = toggleDone(d, 's1', 6000)
    expect(d.sets[0].completedAt).toBe(0)
  })
  it('removes a set', () => {
    const d = removeSet(addSet(d0(), 'bench', 's1'), 's1')
    expect(d.sets).toHaveLength(0)
  })
  it('finalize keeps only completed sets and stamps endedAt', () => {
    let d = addSet(addSet(d0(), 'bench', 's1'), 'bench', 's2')
    d = toggleDone(d, 's1', 2000)
    const f = finalize(d, 9000)!
    expect(f.sets.map((s) => s.id)).toEqual(['s1'])
    expect(f.workout.endedAt).toBe(9000)
  })
  it('finalize returns null when nothing is done', () => {
    expect(finalize(addSet(d0(), 'bench', 's1'), 9000)).toBeNull()
  })
})

describe('step', () => {
  it('adds without float noise and clamps at min', () => {
    expect(step(0.1, 0.2)).toBe(0.3)
    expect(step(1, -2.5)).toBe(0)
    expect(step(2, -5, 1)).toBe(1)
  })
})

describe('history helpers', () => {
  const mk = (o: Partial<WorkoutSet>): WorkoutSet => ({
    id: 'x', workoutId: 'old', exerciseId: 'bench', order: 0, weightKg: 50, reps: 5,
    isWarmup: false, completedAt: 1, ...o,
  })
  it('seedFromHistory skips warm-ups and unfinished sets', () => {
    const h = [mk({ weightKg: 60 }), mk({ weightKg: 20, isWarmup: true, completedAt: 3 }), mk({ weightKg: 99, completedAt: 0 })]
    expect(seedFromHistory(h)).toEqual({ weightKg: 60, reps: 5 })
    expect(seedFromHistory([])).toBeUndefined()
  })
  it('draftFromSets copies working sets as pending', () => {
    let n = 0
    const d = draftFromSets('w2', 'Repeat', 10, [mk({ order: 1, weightKg: 70 }), mk({ order: 0, isWarmup: true })], () => `n${n++}`)
    expect(d.sets).toHaveLength(1)
    expect(d.sets[0]).toMatchObject({ workoutId: 'w2', weightKg: 70, completedAt: 0 })
  })
})
