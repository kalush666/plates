import { describe, expect, it } from 'vitest'
import { buildPlan, splitFor, type PlanAnswers } from './planBuilder'
import { SEED_EXERCISES } from './seedExercises'

const base: PlanAnswers = { days: 3, goal: 'general', experience: 'beginner', gear: 'gym' }
const make = (a: Partial<PlanAnswers> = {}) => { let n = 0; return buildPlan({ ...base, ...a }, SEED_EXERCISES, () => `r${n++}`) }
const byId = new Map(SEED_EXERCISES.map((e) => [e.id, e]))

describe('splitFor', () => {
  it.each([[2, 'full,full'], [4, 'upper,lower,upper,lower'], [5, 'push,pull,legs,upper,lower'], [6, 'push,pull,legs,push,pull,legs']] as const)(
    '%i days', (days, expected) => expect(splitFor({ ...base, days }).join(',')).toBe(expected))
  it('3 days: beginners full body, others push/pull/legs', () => {
    expect(splitFor(base).join(',')).toBe('full,full,full')
    expect(splitFor({ ...base, experience: 'intermediate' }).join(',')).toBe('push,pull,legs')
  })
})

describe('buildPlan', () => {
  it('schedules one routine per training day on the right weekdays (Sunday = 0)', () => {
    const p = make()
    expect(p.routines).toHaveLength(3)
    expect(p.schedule.map((id) => id ?? '-').join(',')).toBe('-,r0,-,r1,-,r2,-')
  })
  it('names repeats A, B, C and keeps unique names', () => {
    expect(make().routines.map((r) => r.name)).toEqual(['Full body A', 'Full body B', 'Full body C'])
    expect(make({ days: 6 }).routines.map((r) => r.name)).toEqual(['Push day A', 'Pull day A', 'Leg day A', 'Push day B', 'Pull day B', 'Leg day B'])
  })
  it('day B differs from day A for the same focus', () => {
    const [a, b] = make({ days: 4 }).routines.filter((r) => r.name.startsWith('Upper'))
    expect(a.exercises.map((e) => e.exerciseId)).not.toEqual(b.exercises.map((e) => e.exerciseId))
  })
  it('never repeats an exercise inside one routine and only uses library ids', () => {
    for (const days of [2, 3, 4, 5, 6] as const) for (const gear of ['gym', 'dumbbells', 'bodyweight'] as const) {
      for (const r of make({ days, gear }).routines) {
        const ids = r.exercises.map((e) => e.exerciseId)
        expect(new Set(ids).size).toBe(ids.length)
        expect(ids.every((id) => byId.has(id))).toBe(true)
        expect(ids.length).toBeGreaterThan(2)
      }
    }
  })
  it('respects gear', () => {
    const eq = (gear: PlanAnswers['gear']) => make({ days: 6, gear }).routines.flatMap((r) => r.exercises.map((e) => byId.get(e.exerciseId)!))
    expect(eq('dumbbells').every((e) => ['dumbbell', 'bodyweight', 'kettlebell', 'other'].includes(e.equipment))).toBe(true)
    expect(eq('bodyweight').every((e) => ['bodyweight', 'other'].includes(e.equipment) || ['Lunge', 'Walking lunge', 'Step-up', 'Bulgarian split squat'].includes(e.name))).toBe(true)
  })
  it('goal sets main-lift reps; intermediates do 4 sets on main lifts', () => {
    expect(make({ goal: 'strength' }).routines[0].exercises[0].targetReps).toBe(5)
    expect(make({ goal: 'muscle' }).routines[0].exercises[0].targetReps).toBe(10)
    expect(make({ experience: 'intermediate' }).routines[0].exercises[0].targetSets).toBe(4)
    expect(make().routines[0].exercises[0].targetSets).toBe(3)
  })
  it('is deterministic', () => expect(make({ days: 5 })).toEqual(make({ days: 5 })))
})
