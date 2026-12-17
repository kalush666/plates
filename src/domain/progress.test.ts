import { describe, expect, it } from 'vitest'
import { exerciseSeries, seriesStats, weeklyCounts } from './progress'
import type { WorkoutSet } from './types'

const wk = (id: string, startedAt: number) => ({ id, startedAt })
let n = 0
const st = (workoutId: string, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet =>
  ({ id: `s${n++}`, workoutId, exerciseId: 'bench', order: 0, weightKg, reps, isWarmup: false, completedAt: 1, ...extra })
const W = [wk('b', 200), wk('a', 100)] // deliberately unsorted

describe('exerciseSeries', () => {
  const sets = [st('a', 60, 5), st('a', 60, 8), st('a', 100, 10, { isWarmup: true }), st('b', 70, 3), st('a', 50, 5, {})]
  it('heaviest: best working set per workout, sorted by time, warm-ups ignored', () => {
    expect(exerciseSeries(W, sets, 'bench', 'weighted', 'heaviest')).toEqual([{ t: 100, v: 60 }, { t: 200, v: 70 }])
  })
  it('e1rm uses Epley on the best set', () => {
    const [a] = exerciseSeries(W, sets, 'bench', 'weighted', 'e1rm')
    expect(a.v).toBeCloseTo(60 * (1 + 8 / 30))
  })
  it('volume sums working sets', () => {
    expect(exerciseSeries(W, sets, 'bench', 'weighted', 'volume')[0].v).toBe(300 + 480 + 250)
  })
  it('ignores other exercises and unknown workouts', () => {
    expect(exerciseSeries(W, [st('zzz', 99, 9), { ...st('a', 80, 5), exerciseId: 'squat' }], 'bench', 'weighted', 'heaviest')).toEqual([])
  })
  it('drops zero-load points (bodyweight reps)', () => {
    expect(exerciseSeries(W, [st('a', 0, 10)], 'bench', 'bodyweight', 'e1rm')).toEqual([])
  })
  it('assisted uses bodyweight minus assist', () => {
    expect(exerciseSeries(W, [st('a', 30, 5)], 'bench', 'assisted', 'heaviest', 80)[0].v).toBe(50)
    expect(exerciseSeries(W, [st('a', 30, 5)], 'bench', 'assisted', 'heaviest')).toEqual([])
  })
})

describe('weeklyCounts', () => {
  const at = (d: number, h = 12) => new Date(2025, 0, d, h).getTime() // 2025-01-05 is a Sunday
  it('returns N weeks ending this week, zero-filled, Sun-Sat', () => {
    const out = weeklyCounts([at(5), at(11, 23), at(12, 0), at(26)], 4, at(28))
    expect(out.map((p) => p.v)).toEqual([2, 1, 0, 1])
    expect(out[3].t).toBe(new Date(2025, 0, 26).getTime())
  })
})

describe('seriesStats', () => {
  it('first, latest, best, change', () => {
    expect(seriesStats([{ t: 1, v: 50 }, { t: 2, v: 70 }, { t: 3, v: 60 }])).toEqual({ first: 50, latest: 60, best: 70, change: 10 })
  })
  it('empty', () => { expect(seriesStats([])).toBeUndefined() })
})
