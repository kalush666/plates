import { describe, expect, it } from 'vitest'
import { describePr } from './prText'

describe('describePr', () => {
  it('writes old and new values in the display unit', () => {
    expect(describePr({ kind: 'heaviest', before: 100, after: 102.5 }, 'kg')).toBe('Heaviest 100 → 102.5 kg')
    expect(describePr({ kind: 'e1rm', before: 100, after: 110 }, 'lb')).toBe('Est. 1RM 220.5 → 242.5 lb')
    expect(describePr({ kind: 'workoutVolume', before: 2400.4, after: 2600 }, 'kg')).toBe('Workout volume 2400 → 2600 kg')
  })
  it('reps at a weight, and a weight never used before', () => {
    expect(describePr({ kind: 'repsAtWeight', before: 8, after: 9, weightKg: 60 }, 'kg')).toBe('Reps at 60 kg 8 → 9')
    expect(describePr({ kind: 'repsAtWeight', before: 0, after: 9, weightKg: 62.5 }, 'kg')).toBe('New best at 62.5 kg: 9 reps')
    expect(describePr({ kind: 'repsAtWeight', before: 0, after: 12 }, 'kg')).toBe('New best: 12 reps')
  })
})

import { headlinePrs } from './prText'
describe('headlinePrs', () => {
  const a = { kind: 'e1rm' as const, before: 1, after: 2 }, r = { kind: 'repsAtWeight' as const, before: 0, after: 5 }
  it('drops reps-at-weight when another record came with it, keeps it alone', () => {
    expect(headlinePrs([a, r])).toEqual([a])
    expect(headlinePrs([r])).toEqual([r])
    expect(headlinePrs([])).toEqual([])
  })
})
