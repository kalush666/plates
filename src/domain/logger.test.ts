import { describe, expect, it } from 'vitest'
import { formatElapsed, doneTime, addSet, adjustRest, draftFromSets, formatClock, restRemainingSec, startRest, stopRest, exerciseOrder, finalize, removeSet, seedFromHistory, startDraft, step, toggleDone, updateSet, setRpe } from './logger'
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

describe('rest timer', () => {
  it('stores an end timestamp', () => {
    expect(startRest(d0(), 10_000, 90).restEndsAt).toBe(100_000)
  })
  it('adjusts by 30 s and ignores a missing timer', () => {
    const d = startRest(d0(), 0, 90)
    expect(adjustRest(d, 30).restEndsAt).toBe(120_000)
    expect(adjustRest(d, -30).restEndsAt).toBe(60_000)
    expect(adjustRest(d0(), 30).restEndsAt).toBeUndefined()
  })
  it('stop removes the key', () => {
    expect('restEndsAt' in stopRest(startRest(d0(), 0, 90))).toBe(false)
  })
  it('remaining rounds up and never goes negative', () => {
    expect(restRemainingSec(90_000, 0)).toBe(90)
    expect(restRemainingSec(90_000, 89_001)).toBe(1)
    expect(restRemainingSec(90_000, 90_000)).toBe(0)
    expect(restRemainingSec(90_000, 200_000)).toBe(0)
  })
  it('formats m:ss', () => {
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(65)).toBe('1:05')
    expect(formatClock(600)).toBe('10:00')
  })
  it('finalize drops the timer', () => {
    const d = toggleDone(addSet(startRest(d0(), 0, 90), 'bench', 's1'), 's1', 5)
    expect(finalize(d, 9)).not.toHaveProperty('restEndsAt')
  })
})

describe('doneTime', () => {
  const at = (d: number, h = 12) => new Date(2025, 0, d, h).getTime()
  it('uses the clock for a workout started today', () => {
    expect(doneTime(startDraft('w', 'x', at(10, 8)), at(10, 20))).toBe(at(10, 20))
  })
  it('uses the start time for a workout logged for an earlier day', () => {
    expect(doneTime(startDraft('w', 'x', at(8)), at(10, 20))).toBe(at(8))
  })
})

describe('formatElapsed', () => {
  it('formats h:mm:ss', () => {
    expect(formatElapsed(12_000)).toBe('0:00:12')
    expect(formatElapsed(3_725_000)).toBe('1:02:05')
    expect(formatElapsed(-5)).toBe('0:00:00')
  })
})

describe('setRpe', () => {
  const d = addSet(d0(), 'bench', 's1')
  it('sets, replaces, and clears by tapping the same value or undefined', () => {
    const a = setRpe(d, 's1', 8)
    expect(a.sets[0].rpe).toBe(8)
    expect(setRpe(a, 's1', 9).sets[0].rpe).toBe(9)
    expect('rpe' in setRpe(a, 's1', 8).sets[0]).toBe(false)
    expect('rpe' in setRpe(a, 's1', undefined).sets[0]).toBe(false)
  })
  it('ignores out-of-range values and other sets', () => {
    expect('rpe' in setRpe(d, 's1', 11).sets[0]).toBe(false)
    expect(setRpe(d, 'nope', 8)).toEqual(d)
  })
})

describe('patchOpenSets', () => {
  it('changes only the unfinished sets of that exercise', async () => {
    const { patchOpenSets, addSet, toggleDone, startDraft } = await import('./logger')
    let d = startDraft('w', 'W', 1)
    d = addSet(d, 'a', 's1'); d = addSet(d, 'a', 's2'); d = addSet(d, 'b', 's3')
    d = toggleDone(d, 's1', 5)
    const out = patchOpenSets(d, 'a', { weightKg: 82.5 })
    expect(out.sets.map((s) => s.weightKg)).toEqual([0, 82.5, 0])
  })
})
