import { describe, expect, it } from 'vitest'
import { musclesOfSets } from './muscles'
import type { Exercise, WorkoutSet } from './types'

const ex = (id: string, muscleGroups: string[]): Exercise => ({ id, name: id, muscleGroups, equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] })
const set = (exerciseId: string, order: number, isWarmup = false): WorkoutSet =>
  ({ id: `${exerciseId}${order}`, workoutId: 'w', exerciseId, order, weightKg: 1, reps: 1, isWarmup, completedAt: 1 })

describe('musclesOfSets', () => {
  const lib = [ex('bench', ['chest', 'triceps']), ex('row', ['back', 'biceps'])]
  it('unions muscle groups in exercise order', () => {
    expect(musclesOfSets([set('row', 1), set('bench', 0)], lib)).toEqual(['chest', 'triceps', 'back', 'biceps'])
  })
  it('ignores warm-ups and unknown exercises', () => {
    expect(musclesOfSets([set('bench', 0, true), set('ghost', 1), set('row', 2)], lib)).toEqual(['back', 'biceps'])
  })
  it('is empty with no sets', () => expect(musclesOfSets([], lib)).toEqual([]))
})
