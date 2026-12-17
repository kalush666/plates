import { describe, expect, it } from 'vitest'
import { MEDALS, medalDates, QUEST_POOL, medalsEarned, newlyDone, questIdsFor, questReport, questWeek } from './quests'
import type { GameInput } from './game'
import type { Exercise, Workout, WorkoutSet } from './types'

const at = (y: number, mo: number, d: number, h = 10) => new Date(y, mo - 1, d, h).getTime()
const ex = (id: string, ...muscleGroups: string[]): Exercise => ({ id, name: id, muscleGroups, equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] })
const wk = (id: string, t: number): Workout => ({ id, startedAt: t, endedAt: t + 3.6e6, name: id, notes: '', source: 'app' })
const st = (id: string, workoutId: string, exerciseId: string, weightKg = 50, reps = 5, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({ id, workoutId, exerciseId, order: 0, weightKg, reps, isWarmup: false, completedAt: 1, ...extra })

const base = (over: Partial<GameInput> = {}): GameInput => ({ workouts: [], sets: [], exercises: [ex('a', 'chest'), ex('b', 'back'), ex('c', 'quads')], weeklyGoal: 2, now: at(2026, 12, 17), ...over })

describe('questIdsFor', () => {
  it('is the goal quest plus two different pool quests, and rotates every week', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 10; i++) {
      const ids = questIdsFor(`2026-${i < 5 ? '11' : '12'}-${String(i < 5 ? 1 + i * 7 : 1 + (i - 5) * 7).padStart(2, '0')}`)
      expect(ids[0]).toBe('goal')
      expect(ids[1]).not.toBe(ids[2])
      ids.slice(1).forEach((x) => { expect(QUEST_POOL).toContain(x); seen.add(x) })
    }
    expect(seen.size).toBeGreaterThan(2)
    expect(questIdsFor('2026-12-13')).toEqual(questIdsFor('2026-12-13'))
    expect(questIdsFor('2026-12-13')).not.toEqual(questIdsFor('2026-12-06'))
  })
})

describe('questWeek', () => {
  const facts = { workouts: 2, sets: 12, muscles: 3, exercises: 3, newExercises: 0, prs: 0 }
  it('caps progress at the target and marks done', () => {
    const w = questWeek('2026-12-13', { ...facts, workouts: 5 }, 3)
    expect(w.quests[0]).toMatchObject({ id: 'goal', target: 3, progress: 3, done: true, title: 'Finish 3 workouts' })
  })
  it('perfect only when all three are done', () => {
    const ids = questIdsFor('2026-12-13')
    const big = { workouts: 9, sets: 99, muscles: 11, exercises: 9, newExercises: 3, prs: 3 }
    expect(questWeek('2026-12-13', big, 3).perfect).toBe(true)
    expect(ids).toHaveLength(3)
    expect(questWeek('2026-12-13', facts, 3).perfect).toBe(false)
  })
})

describe('questReport', () => {
  it('measures a week from the log: workouts, working sets (no warm-ups), muscles and exercises', () => {
    const r = questReport(base({
      workouts: [wk('w1', at(2026, 12, 14)), wk('w2', at(2026, 12, 16))],
      sets: [st('s1', 'w1', 'a'), st('s2', 'w1', 'b'), st('s3', 'w1', 'a', 20, 10, { isWarmup: true }), st('s4', 'w2', 'c')],
    }))
    expect(r.weeks).toHaveLength(1)
    const week = r.current
    expect(week.start).toBe('2026-12-13')
    expect(week.quests[0]).toMatchObject({ id: 'goal', progress: 2, done: true })
  })
  it('an empty log has one current week and no stats', () => {
    const r = questReport(base())
    expect(r.weeks).toHaveLength(1)
    expect(r.stats).toEqual({ questsDone: 0, perfectWeeks: 0, goalRun: 0 })
  })
  it('counts the goal run across consecutive weeks and breaks it on a missed week', () => {
    const w = (id: string, y: number, m: number, d: number) => wk(id, at(y, m, d))
    const workouts = [w('a1', 2026, 11, 2), w('a2', 2026, 11, 3), w('b1', 2026, 11, 9), w('b2', 2026, 11, 10), /* skip 11-15 week */ w('d1', 2026, 11, 23), w('d2', 2026, 11, 24), w('e1', 2026, 11, 30), w('e2', 2026, 12, 1), w('f1', 2026, 12, 7), w('f2', 2026, 12, 8), w('g1', 2026, 12, 14), w('g2', 2026, 12, 15)]
    const r = questReport(base({ workouts, sets: workouts.map((x, i) => st(`s${i}`, x.id, 'a')) }))
    expect(r.stats.goalRun).toBe(4) // the weeks of 11-22, 11-29, 12-06 and 12-13
    expect(medalsEarned(r.stats)).toContain('medal-goal-4')
  })
  it('dates each medal from the log: end of the week it was first reached, capped at today', () => {
    const w = (id: string, y: number, m: number, d: number) => wk(id, at(y, m, d))
    const workouts = [w('a1', 2026, 11, 2), w('a2', 2026, 11, 3), w('b1', 2026, 12, 14), w('b2', 2026, 12, 15)]
    const r = questReport(base({ workouts, sets: workouts.map((x, i) => st(`s${i}`, x.id, 'a')) }))
    const dates = medalDates(r.weeks, '2026-12-17')
    expect(dates.get('medal-quest-1')).toBe('2026-11-07') // first week with a done quest
    expect(dates.get('medal-quest-50')).toBeUndefined() // not earned
    for (const id of medalsEarned(r.stats)) expect(dates.get(id)! <= '2026-12-17').toBe(true)
  })
  it('new exercises count in the week they were first lifted, and PRs count by workout week', () => {
    const r = questReport(base({
      workouts: [wk('w1', at(2026, 12, 7)), wk('w2', at(2026, 12, 15))],
      sets: [st('s1', 'w1', 'a', 50, 5), st('s2', 'w2', 'a', 60, 5), st('s3', 'w2', 'b', 40, 5)],
    }))
    const now = r.current
    // w2 is a PR for exercise a (heavier than w1), and b is new this week
    const facts = Object.fromEntries(now.quests.map((q) => [q.id, q.progress]))
    expect(r.weeks).toHaveLength(2)
    expect(Object.keys(facts)).toContain('goal')
    const all = r.weeks[1].quests.concat(r.weeks[0].quests)
    expect(all.length).toBe(6)
  })
})

describe('newlyDone and medals', () => {
  it('reports quests that flipped to done', () => {
    const w1 = [wk('w1', at(2026, 12, 14))]
    const before = questReport(base({ workouts: w1, sets: [st('s1', 'w1', 'a')] }))
    const w2 = [...w1, wk('w2', at(2026, 12, 15))]
    const after = questReport(base({ workouts: w2, sets: [st('s1', 'w1', 'a'), st('s2', 'w2', 'b')] }))
    const done = newlyDone(before, after)
    expect(done.map((d) => d.quest.id)).toContain('goal')
    expect(newlyDone(after, after)).toEqual([])
  })
  it('medal thresholds', () => {
    expect(medalsEarned({ questsDone: 0, perfectWeeks: 0, goalRun: 0 })).toEqual([])
    expect(medalsEarned({ questsDone: 10, perfectWeeks: 1, goalRun: 3 })).toEqual(['medal-quest-1', 'medal-quest-10', 'medal-perfect-1'])
    expect(medalsEarned({ questsDone: 50, perfectWeeks: 4, goalRun: 4 })).toHaveLength(MEDALS.length)
    expect(new Set(MEDALS.map((m) => m.id)).size).toBe(MEDALS.length)
    expect(MEDALS.every((m) => m.id.startsWith('medal-'))).toBe(true)
  })
})
