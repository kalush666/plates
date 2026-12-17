import { describe, expect, it } from 'vitest'
import { fmtSets, heatLevel, heatMap, setsPerMuscle, untrained } from './muscleVolume'
import type { Exercise, Workout, WorkoutSet } from './types'

const at = (d: number) => new Date(2026, 11, d, 10).getTime() // Dec d 2026
const wk = (id: string, d: number): Workout => ({ id, startedAt: at(d), endedAt: at(d) + 1, name: id, notes: '', source: 'app' })
const ex = (id: string, muscleGroups: string[]): Exercise => ({ id, name: id, muscleGroups, equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] })
const st = (id: string, workoutId: string, exerciseId: string, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id, workoutId, exerciseId, order: 0, weightKg: 50, reps: 5, isWarmup: false, completedAt: 1, ...extra })
const exercises = [ex('bench', ['chest', 'triceps', 'shoulders']), ex('curl', ['biceps']), ex('odd', ['neck']), ex('none', [])]

describe('setsPerMuscle', () => {
  const workouts = [wk('new', 16), wk('mid', 8), wk('old', 1)]
  const sets = [
    st('a', 'new', 'bench'), st('b', 'new', 'bench'), st('c', 'new', 'curl'), st('w', 'new', 'bench', { isWarmup: true }), st('p', 'new', 'curl', { completedAt: 0 }),
    st('d', 'mid', 'curl'), st('e', 'old', 'bench'),
  ]
  it('primary counts 1, other listed muscles 0.5; warm-ups and unfinished sets are ignored', () => {
    const v = setsPerMuscle(workouts, sets, exercises, '2026-12-17', 7)
    expect(v.sets).toMatchObject({ chest: 2, triceps: 1, shoulders: 1, biceps: 1, quads: 0 })
    expect(v.total).toBe(3)
  })
  it('the window is the last N days including today', () => {
    expect(setsPerMuscle(workouts, sets, exercises, '2026-12-17', 7).sets.biceps).toBe(1) // Dec 11..17
    expect(setsPerMuscle(workouts, sets, exercises, '2026-12-17', 30).sets.biceps).toBe(2) // Nov 18..Dec 17
    expect(setsPerMuscle(workouts, sets, exercises, '2026-12-17', 30).sets.chest).toBe(3)
    expect(setsPerMuscle(workouts, sets, exercises, '2026-12-08', 7).sets.biceps).toBe(1) // Dec 2..8: only "mid"
  })
  it('exercises with no known muscle (or deleted) are unmapped, not dropped', () => {
    const v = setsPerMuscle(workouts, [st('x', 'new', 'odd'), st('y', 'new', 'none'), st('z', 'new', 'gone'), st('k', 'new', 'curl')], exercises, '2026-12-17', 7)
    expect(v).toMatchObject({ unmapped: 3, total: 4 })
    expect(v.sets.biceps).toBe(1)
  })
  it('lists untrained muscles in standard order', () => {
    const v = setsPerMuscle(workouts, sets, exercises, '2026-12-17', 7)
    expect(untrained(v)).toEqual(['back', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'])
  })
})

describe('heat', () => {
  it('levels by sets per week', () => {
    expect([0, 1, 4.5, 5, 9.5, 10, 20, 21].map((n) => heatLevel(n, 7))).toEqual([0, 1, 1, 2, 2, 3, 3, 4])
  })
  it('a 30 day count is averaged per week', () => {
    expect(heatLevel(43, 30)).toBe(3) // about 10 a week
    expect(heatLevel(20, 30)).toBe(1)
  })
  it('heatMap covers every muscle; fmtSets keeps halves', () => {
    const v = setsPerMuscle([wk('n', 16)], [st('a', 'n', 'bench')], exercises, '2026-12-17', 7)
    expect(heatMap(v, 7)).toMatchObject({ chest: 1, triceps: 1, quads: 0 })
    expect(fmtSets(1.5)).toBe('1.5'); expect(fmtSets(2)).toBe('2')
  })
})
