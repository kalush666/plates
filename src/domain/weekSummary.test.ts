import { describe, expect, it } from 'vitest'
import { recapDue, volumeChangePct, weekSummary } from './weekSummary'
import type { GameInput } from './game'
import type { Exercise, Workout, WorkoutSet } from './types'

const at = (y: number, mo: number, d: number, h = 10) => new Date(y, mo - 1, d, h).getTime()
const bench: Exercise = { id: 'bench', name: 'Bench', muscleGroups: ['chest'], equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] }
const wk = (id: string, t: number): Workout => ({ id, startedAt: t, endedAt: t + 3.6e6, name: id, notes: '', source: 'app' })
const st = (id: string, workoutId: string, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id, workoutId, exerciseId: 'bench', order: 0, weightKg, reps, isWarmup: false, completedAt: 1, ...extra })

// Weeks: Sun 2026-11-29 .. Sat 12-05, and Sun 12-06 .. Sat 12-12.
const input = (over: Partial<GameInput> = {}): GameInput => ({
  workouts: [wk('a', at(2026, 11, 30)), wk('b', at(2026, 12, 7)), wk('c', at(2026, 12, 9))],
  sets: [st('a1', 'a', 60, 5), st('b1', 'b', 65, 5), st('b0', 'b', 40, 10, { isWarmup: true }), st('c1', 'c', 70, 5, { setType: 'failure' })],
  exercises: [bench], weeklyGoal: 2, restDays: ['2026-12-08', '2026-12-09'], now: at(2026, 12, 13), ...over,
})

describe('weekSummary', () => {
  const s = weekSummary(input(), '2026-12-06')
  it('counts workouts against the goal, rest days (a workout day is not also a rest day) and sets without warm-ups', () => {
    expect(s).toMatchObject({ start: '2026-12-06', end: '2026-12-12', workouts: 2, goal: 2, goalMet: true, restDays: 1, sets: 2 })
    expect(s.days.map((d) => d.state)).toEqual(['none', 'workout', 'rest', 'workout', 'none', 'none', 'none'])
  })
  it('volume ignores warm-ups and compares with the week before', () => {
    expect(s.volumeKg).toBe(65 * 5 + 70 * 5)
    expect(s.prevVolumeKg).toBe(300)
    expect(volumeChangePct(s)).toBe(125)
  })
  it('PRs, XP and best lift come from the log; a failure set counts like a normal one', () => {
    expect(s.prs).toBeGreaterThan(0)
    expect(s.best).toEqual({ exerciseId: 'bench', weightKg: 70, reps: 5 })
    expect(s.xp).toBeGreaterThan(100)
  })
  it('an empty week is all zeros with no best lift', () => {
    const e = weekSummary(input(), '2026-12-13')
    expect(e).toMatchObject({ workouts: 0, restDays: 0, sets: 0, volumeKg: 0, prs: 0, xp: 0, goalMet: false })
    expect(e.best).toBeUndefined()
    expect(volumeChangePct(e)).toBeUndefined()
  })
})

describe('recapDue', () => {
  const prev = { start: '2026-12-06', workouts: 2, restDays: 0 }
  it('shows Sunday to Tuesday only, once, and only when last week had activity', () => {
    expect(recapDue(at(2026, 12, 13), prev)).toBe(true) // Sunday
    expect(recapDue(at(2026, 12, 15), prev)).toBe(true) // Tuesday
    expect(recapDue(at(2026, 12, 16), prev)).toBe(false) // Wednesday
    expect(recapDue(at(2026, 12, 13), prev, '2026-12-06')).toBe(false) // dismissed
    expect(recapDue(at(2026, 12, 13), { ...prev, workouts: 0 })).toBe(false)
    expect(recapDue(at(2026, 12, 13), { ...prev, workouts: 0, restDays: 1 })).toBe(true)
  })
})
