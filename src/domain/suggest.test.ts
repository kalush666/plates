import { describe, expect, it } from 'vitest'
import { suggestNext, type SessionSet } from './suggest'

const s = (w: number, ...reps: number[]): SessionSet[] => reps.map((r) => ({ weightKg: w, reps: r }))
const o = { kind: 'weighted' as const, incrementKg: 2.5 }

describe('suggestNext', () => {
  it('adds the increment when every set at the top weight hit the target reps', () => {
    expect(suggestNext([s(80, 10, 10, 10)], o)).toMatchObject({ kind: 'progress', weightKg: 82.5 })
    expect(suggestNext([s(80, 12, 10)], { ...o, topReps: 12 })).toMatchObject({ kind: 'reps', reps: 11 })
  })
  it('only looks at the top weight, so a lighter back-off set does not block progress', () => {
    expect(suggestNext([[...s(80, 10, 10), ...s(60, 6)]], o)).toMatchObject({ kind: 'progress', weightKg: 82.5 })
  })
  it('says what last time actually was, not the ceiling', () => {
    expect(suggestNext([s(50, 12, 12, 12)], o)).toMatchObject({ kind: 'progress', weightKg: 52.5, reason: 'All sets hit 12 reps last time' })
    expect(suggestNext([s(50, 12, 12, 12)], { ...o, topReps: 12 })).toMatchObject({ kind: 'progress' })
    expect(suggestNext([s(50, 10, 10, 10)], { ...o, topReps: 12 })).toMatchObject({ kind: 'reps', reps: 11 })
  })
  it('otherwise aims for one more rep than the weakest set', () => {
    expect(suggestNext([s(80, 10, 8, 9)], o)).toEqual({ kind: 'reps', weightKg: 80, reps: 9, reason: expect.any(String) })
  })
  it('suggests a deload after three sessions with no new best (needs four sessions)', () => {
    const flat = [s(80, 8), s(80, 8), s(80, 8), s(80, 8)]
    expect(suggestNext(flat, o)).toMatchObject({ kind: 'deload', weightKg: 72.5 })
    expect(suggestNext(flat.slice(0, 3), o)?.kind).toBe('reps')
    // a recent improvement means no deload
    expect(suggestNext([s(82.5, 8), s(80, 8), s(80, 8), s(80, 8)], o)?.kind).toBe('reps')
  })
  it('progress wins over deload', () => {
    expect(suggestNext([s(80, 10), s(80, 10), s(80, 10), s(80, 10)], o)?.kind).toBe('progress')
  })
  it('stays quiet for bodyweight and assisted lifts, no history, or empty sets', () => {
    expect(suggestNext([s(80, 10)], { ...o, kind: 'bodyweight' })).toBeUndefined()
    expect(suggestNext([s(80, 10)], { ...o, kind: 'assisted' })).toBeUndefined()
    expect(suggestNext([], o)).toBeUndefined()
    expect(suggestNext([s(0, 10)], o)).toBeUndefined()
  })
  it('works with a pound-sized increment', () => {
    expect(suggestNext([s(60, 10)], { ...o, incrementKg: 2.27 })).toMatchObject({ weightKg: 62.27 })
  })
})
