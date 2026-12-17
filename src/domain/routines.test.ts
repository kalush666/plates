import { describe, expect, it } from 'vitest'
import {
  addExercise, draftFromRoutine, moveExercise, newRoutine, removeExercise, routineFromSets, routineMuscles,
  routinesFromWorkouts, setTarget,
} from './routines'
import type { Exercise, Workout, WorkoutSet } from './types'

const set = (workoutId: string, exerciseId: string, order: number, reps: number, isWarmup = false): WorkoutSet =>
  ({ id: `${workoutId}-${order}`, workoutId, exerciseId, order, weightKg: 50, reps, isWarmup, completedAt: 1 })
const wk = (id: string, name: string, startedAt: number): Workout => ({ id, name, startedAt, endedAt: startedAt + 1, notes: '', source: 'app' })
const ex = (id: string, muscleGroups: string[]): Exercise => ({ id, name: id, muscleGroups, equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] })

describe('routine editing', () => {
  it('adds once, removes, and moves within bounds', () => {
    let r = addExercise(addExercise(addExercise(newRoutine('r'), 'a'), 'b'), 'a')
    expect(r.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b'])
    r = moveExercise(r, 'b', -1)
    expect(r.exercises.map((e) => e.exerciseId)).toEqual(['b', 'a'])
    expect(moveExercise(r, 'b', -1)).toBe(r)
    expect(removeExercise(r, 'b').exercises).toHaveLength(1)
  })
  it('clamps targets to 1..30', () => {
    const r = addExercise(newRoutine('r'), 'a')
    expect(setTarget(r, 'a', { targetSets: 0 }).exercises[0].targetSets).toBe(1)
    expect(setTarget(r, 'a', { targetReps: 99 }).exercises[0].targetReps).toBe(30)
  })
})

describe('routineMuscles', () => {
  it('lists unique groups in order', () => {
    let r = addExercise(addExercise(newRoutine('r'), 'bench'), 'fly')
    r = addExercise(r, 'unknown')
    expect(routineMuscles(r, [ex('bench', ['Chest', 'Triceps']), ex('fly', ['Chest'])])).toEqual(['Chest', 'Triceps'])
  })
})

describe('draftFromRoutine', () => {
  it('makes targetSets pending sets per exercise, seeded weights, target reps', () => {
    let r = addExercise(addExercise(newRoutine('r', 'Push'), 'bench'), 'fly')
    r = setTarget(setTarget(r, 'bench', { targetSets: 2, targetReps: 5 }), 'fly', { targetSets: 1 })
    let n = 0
    const d = draftFromRoutine(r, 'w', 10, () => `s${n++}`, new Map([['bench', { weightKg: 80, reps: 3 }]]))
    expect(d.workout.name).toBe('Push')
    expect(d.sets.map((s) => [s.exerciseId, s.weightKg, s.reps, s.completedAt])).toEqual([['bench', 80, 5, 0], ['bench', 80, 5, 0], ['fly', 0, 8, 0]])
    expect(d.sets.map((s) => s.order)).toEqual([0, 1, 2])
  })
})

describe('routineFromSets', () => {
  it('ignores warm-ups, counts sets, takes the most common reps, keeps order', () => {
    const r = routineFromSets('r', ' Pull ', [set('w', 'row', 0, 12, true), set('w', 'row', 1, 8), set('w', 'row', 2, 8), set('w', 'row', 3, 6), set('w', 'curl', 4, 10)])
    expect(r.name).toBe('Pull')
    expect(r.exercises).toEqual([{ exerciseId: 'row', targetSets: 3, targetReps: 8 }, { exerciseId: 'curl', targetSets: 1, targetReps: 10 }])
  })
})

describe('routinesFromWorkouts', () => {
  it('groups by name using the latest workout, skips existing names and empty workouts', () => {
    const ws = [wk('a1', 'Push day', 1), wk('a2', 'push day', 5), wk('b', 'Legs', 2), wk('c', 'Rest', 3), wk('d', 'Old', 4)]
    const ss = [set('a1', 'bench', 0, 5), set('a2', 'bench', 0, 8), set('a2', 'bench', 1, 8), set('b', 'squat', 0, 5), set('d', 'x', 0, 5)]
    let n = 0
    const rs = routinesFromWorkouts(ws, ss, ['old'], () => `id${n++}`)
    expect(rs.map((r) => r.name)).toEqual(['Legs', 'push day'])
    expect(rs[1].exercises).toEqual([{ exerciseId: 'bench', targetSets: 2, targetReps: 8 }])
  })
})
