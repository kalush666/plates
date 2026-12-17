import { describe, expect, it } from 'vitest'
import { exerciseHistory } from './history'
import type { WorkoutSet } from './types'

let n = 0
const st = (workoutId: string, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet =>
  ({ id: `s${n++}`, workoutId, exerciseId: 'bench', order: n, weightKg, reps, isWarmup: false, completedAt: 1, ...extra })
const W = [{ id: 'b', startedAt: 200, name: 'Push B' }, { id: 'a', startedAt: 100, name: 'Push A' }] // unsorted on purpose
const bench = { id: 'bench', kind: 'weighted' as const }

describe('exerciseHistory', () => {
  const sets = [st('a', 60, 8), st('a', 60, 6), st('a', 40, 10, { isWarmup: true }), st('b', 65, 5, { rpe: 8 }), st('b', 100, 1), st('other', 999, 9), { ...st('a', 500, 5), exerciseId: 'squat' }]
  const h = exerciseHistory(W, sets, bench)

  it('lists sessions newest first and ignores other exercises and unknown workouts', () => {
    expect(h.sessions.map((s) => s.name)).toEqual(['Push B', 'Push A'])
    expect(h.sessions[1].sets).toHaveLength(3)
  })
  it('keeps warm-ups in the list but out of volume, top weight and records', () => {
    const a = h.sessions[1]
    expect(a.volumeKg).toBe(60 * 8 + 60 * 6)
    expect(a.topKg).toBe(60)
    expect(h.records.heaviest).toMatchObject({ weightKg: 100, reps: 1, t: 200 })
  })
  it('finds all-time bests', () => {
    expect(h.records.e1rm!.weightKg).toBe(100) // 100 x 1 = 103.3 beats 65 x 5 = 75.8
  })
  it('flags records as they happened and carries RPE', () => {
    const b = h.sessions[0]
    expect(b.sets[0].rpe).toBe(8)
    expect(h.sessions[1].sets.every((s) => s.prs.length === 0)).toBe(true) // first workout: no records
    expect(b.sets.some((s) => s.prs.includes('heaviest'))).toBe(true)
  })
  it('best volume and its PR flag', () => {
    expect(h.records.volume).toEqual({ value: 840, t: 100 })
    expect(h.sessions[0].volumePr).toBe(false) // 425 < 840 in session a
  })
  it('empty when nothing was logged', () => {
    expect(exerciseHistory(W, [], bench)).toEqual({ sessions: [], records: {} })
  })
  it('assisted lifts use bodyweight minus assist, and 0 when bodyweight is unknown', () => {
    const assisted = { id: 'bench', kind: 'assisted' as const }
    expect(exerciseHistory(W, [st('a', 30, 5)], assisted, 80).records.heaviest!.value).toBe(50)
    expect(exerciseHistory(W, [st('a', 30, 5)], assisted).records.heaviest).toBeUndefined()
  })
})
