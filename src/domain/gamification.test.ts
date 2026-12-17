import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS, type Stats } from './achievements'
import { analyze, summarize } from './game'
import { levelFor, xpForLevel } from './level'
import { findPrs } from './pr'
import { exerciseId } from './seedExercises'
import { computeStreak, dayKey, weekStart } from './streak'
import type { Exercise, Workout, WorkoutSet } from './types'
import { setXp } from './xp'

const w = (weightKg: number, reps: number, isWarmup = false) => ({ weightKg, reps, isWarmup })

describe('xp', () => {
  it('weighted: 10 + floor(volume/100), capped at 25', () => {
    expect(setXp(w(60, 5), 'weighted')).toBe(13) // 300
    expect(setXp(w(20, 4), 'weighted')).toBe(10) // 80
    expect(setXp(w(100, 5), 'weighted')).toBe(15) // 500
    expect(setXp(w(200, 10), 'weighted')).toBe(25) // 2000 capped
    expect(setXp(w(150, 10), 'weighted')).toBe(25) // 1500 -> exactly cap
  })
  it('weighted with no weight (0 kg) earns no set XP; bodyweight and assisted still do', () => {
    expect(setXp(w(0, 8), 'weighted')).toBe(0)
    expect(setXp(w(0, 8), 'bodyweight')).toBe(11)
    expect(setXp(w(0, 8), 'assisted')).toBe(10)
  })
  it('bodyweight: 10 + floor(reps/5)', () => {
    expect(setXp(w(0, 4), 'bodyweight')).toBe(10)
    expect(setXp(w(0, 5), 'bodyweight')).toBe(11)
    expect(setXp(w(0, 24), 'bodyweight')).toBe(14)
  })
  it('warm-up is 0', () => {
    expect(setXp(w(100, 10, true), 'weighted')).toBe(0)
    expect(setXp(w(0, 10, true), 'bodyweight')).toBe(0)
  })
  it('assisted: bodyweight minus assist, or base XP when bodyweight unknown', () => {
    expect(setXp(w(30, 10), 'assisted', 80)).toBe(15) // 50 kg * 10 = 500
    expect(setXp(w(30, 10), 'assisted')).toBe(10)
    expect(setXp(w(100, 10), 'assisted', 80)).toBe(10) // load floors at 0
  })
})

describe('level', () => {
  it('level 0 below 100 XP', () => {
    expect(levelFor(0).level).toBe(0)
    expect(levelFor(99).level).toBe(0)
  })
  it('boundaries at 100 * n^1.5', () => {
    expect(xpForLevel(4)).toBe(800)
    expect(levelFor(100).level).toBe(1)
    expect(levelFor(282).level).toBe(1)
    expect(levelFor(283).level).toBe(2) // 100 * 2^1.5 = 282.84
    expect(levelFor(799).level).toBe(3)
    expect(levelFor(800).level).toBe(4)
  })
  it('progress fraction', () => {
    const l = levelFor(450) // level 3 needs 520
    expect(l.level).toBe(2)
    expect(l.fraction).toBeGreaterThan(0)
    expect(l.fraction).toBeLessThan(1)
    expect(levelFor(50).fraction).toBe(0.5)
  })
})

const wk = (id: string, startedAt: number): Workout => ({ id, startedAt, endedAt: startedAt + 1, name: id, notes: '', source: 'app' })
let n = 0
const st = (workoutId: string, order: number, weightKg: number, reps: number, extra: Partial<WorkoutSet> = {}, exerciseId = 'bench'): WorkoutSet =>
  ({ id: `s${n++}`, workoutId, exerciseId, order, weightKg, reps, isWarmup: false, completedAt: 1, ...extra })
const kinds = new Map<string, Pick<Exercise, 'kind'>>([['bench', { kind: 'weighted' }], ['pull', { kind: 'bodyweight' }]])

describe('pr', () => {
  it('first-ever set is not a PR', () => {
    const a = st('w1', 0, 60, 5)
    expect(findPrs([wk('w1', 1)], [a], kinds).sets.size).toBe(0)
  })
  it('each kind', () => {
    const base = st('w1', 0, 60, 5)
    const heavier = st('w2', 0, 65, 3) // heaviest, e1rm 71.5 > 70
    const moreReps = st('w3', 0, 60, 6) // reps at weight, e1rm 72 > 71.5
    const r = findPrs([wk('w1', 1), wk('w2', 2), wk('w3', 3)], [base, heavier, moreReps], kinds)
    expect(r.sets.get(heavier.id)).toEqual(['e1rm', 'heaviest', 'repsAtWeight'])
    expect(r.sets.get(moreReps.id)).toEqual(['e1rm', 'repsAtWeight'])
  })
  it('repsAtWeight alone: lighter weight, new rep best at that weight', () => {
    const a = st('w1', 0, 60, 5)
    const b = st('w2', 0, 50, 8) // e1rm 63.3 < 70; no earlier set at 50 kg -> reps record
    const r = findPrs([wk('w1', 1), wk('w2', 2)], [a, b], kinds)
    expect(r.sets.get(b.id)).toEqual(['repsAtWeight'])
  })
  it('nothing in an exercise\'s first workout is a PR', () => {
    const a = st('w1', 0, 60, 5)
    const b = st('w1', 1, 100, 5) // heavier, but same first session
    expect(findPrs([wk('w1', 1)], [a, b], kinds).sets.size).toBe(0)
  })
  it('0 kg weighted sets never set a reps record', () => {
    const a = st('w1', 0, 60, 5)
    const b = st('w2', 0, 0, 20)
    expect(findPrs([wk('w1', 1), wk('w2', 2)], [a, b], kinds).sets.has(b.id)).toBe(false)
  })
  it('ties are not PRs', () => {
    const a = st('w1', 0, 60, 5)
    const b = st('w2', 0, 60, 5)
    expect(findPrs([wk('w1', 1), wk('w2', 2)], [a, b], kinds).sets.size).toBe(0)
  })
  it('warm-ups never count, as history or as records', () => {
    const warm = st('w1', 0, 100, 10, { isWarmup: true })
    const a = st('w1', 1, 60, 5)
    const b = st('w2', 0, 62.5, 5)
    const r = findPrs([wk('w1', 1), wk('w2', 2)], [warm, a, b], kinds)
    expect(r.sets.has(warm.id)).toBe(false)
    expect(r.sets.has(b.id)).toBe(true) // beats 60, not the 100 warm-up
  })
  it('workout volume record needs a prior workout', () => {
    const a1 = st('w1', 0, 60, 5), a2 = st('w1', 1, 60, 5)
    const b1 = st('w2', 0, 60, 5), b2 = st('w2', 1, 60, 5), b3 = st('w2', 2, 60, 5)
    const first = findPrs([wk('w1', 1)], [a1, a2], kinds)
    expect(first.volume.size).toBe(0)
    const second = findPrs([wk('w1', 1), wk('w2', 2)], [a1, a2, b1, b2, b3], kinds)
    expect([...second.volume]).toEqual(['w2:bench'])
  })
  it('bodyweight exercises record on reps', () => {
    const a = st('w1', 0, 0, 8, {}, 'pull'), b = st('w2', 0, 0, 9, {}, 'pull')
    expect(findPrs([wk('w1', 1), wk('w2', 2)], [a, b], kinds).sets.get(b.id)).toEqual(['repsAtWeight'])
  })
})

// Local-time helper so the tests hold in any timezone.
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime()
// 2025-01-05 is a Sunday.
const day = (n: number, h = 12) => at(2025, 1, 5 + n, h)
const key = (n: number) => dayKey(day(n))
const wkOf = (week: number, d = 0) => at(2025, 1, 5 + week * 7 + d)

describe('day streak', () => {
  it('weeks run Sunday to Saturday: Saturday 23:59 and Sunday 00:00 are different weeks', () => {
    expect(weekStart(at(2025, 1, 11, 23, 59))).toBe(at(2025, 1, 5, 0))
    expect(weekStart(at(2025, 1, 12, 0, 0))).toBe(at(2025, 1, 12, 0))
  })
  it('counts consecutive days with a workout', () => {
    const s = computeStreak([day(0), day(1), day(2)], [], 3, day(2, 20))
    expect(s.current).toBe(3)
    expect(s.longest).toBe(3)
    expect(s.todayCounted).toBe(true)
  })
  it('rest days extend the streak', () => {
    const s = computeStreak([day(0), day(2)], [key(1)], 3, day(2, 20))
    expect(s.current).toBe(3)
  })
  it('a past day with neither resets the run, and longest is kept', () => {
    const s = computeStreak([day(0), day(1), day(2), day(4)], [], 3, day(4, 20))
    expect(s.current).toBe(1)
    expect(s.longest).toBe(3)
  })
  it('today is never a miss: an uncounted today keeps yesterday\'s run', () => {
    const s = computeStreak([day(0), day(1)], [], 3, day(2, 8))
    expect(s.current).toBe(2)
    expect(s.todayCounted).toBe(false)
  })
  it('two uncounted days in a row end the streak', () => {
    expect(computeStreak([day(0), day(1)], [], 3, day(3, 8)).current).toBe(0)
  })
  it('rest day today counts; future rest days are ignored', () => {
    const s = computeStreak([day(0)], [key(1), key(5)], 3, day(1, 9))
    expect(s.current).toBe(2)
    expect(s.longest).toBe(2)
  })
  it('two workouts on one day count once', () => {
    expect(computeStreak([day(0, 8), day(0, 18)], [], 3, day(0, 20)).current).toBe(1)
  })
  it('weekly goal progress for this week only', () => {
    const s = computeStreak([day(-1), day(0), day(2)], [], 3, day(3))
    expect(s.doneThisWeek).toBe(2)
    expect(s.remainingThisWeek).toBe(1)
  })
  it('no workouts', () => {
    expect(computeStreak([], [], 3, day(0)).current).toBe(0)
  })
  it('survives a DST change', () => {
    const d = (m: number, dd: number) => at(2025, m, dd)
    expect(computeStreak([d(3, 8), d(3, 9), d(3, 10), d(3, 11)], [], 3, at(2025, 3, 11, 20)).current).toBe(4)
  })
})

const stats = (o: Partial<Stats> = {}): Stats => ({
  workouts: 0, longestStreak: 0, level: 0, prCount: 0, heaviest: new Map(), muscleGroupsInWeek: 0,
  maxWorkoutVolumeKg: 0, distinctExercises: 0, totalVolumeKg: 0, ...o,
})
const ach = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)!

describe('achievements', () => {
  const thresholds: [string, keyof Stats, number][] = [
    ['first-workout', 'workouts', 1], ['workouts-10', 'workouts', 10], ['workouts-50', 'workouts', 50], ['workouts-100', 'workouts', 100],
    ['streak-7', 'longestStreak', 7], ['streak-30', 'longestStreak', 30], ['streak-100', 'longestStreak', 100],
    ['all-muscles', 'muscleGroupsInWeek', 11], ['ten-tonnes', 'maxWorkoutVolumeKg', 10_000],
    ['pr-1', 'prCount', 1], ['pr-10', 'prCount', 10], ['pr-50', 'prCount', 50],
    ['level-5', 'level', 5], ['level-10', 'level', 10], ['variety-10', 'distinctExercises', 10], ['variety-25', 'distinctExercises', 25],
    ['volume-100t', 'totalVolumeKg', 100_000], ['volume-1000t', 'totalVolumeKg', 1_000_000],
  ]
  it.each(thresholds)('%s unlocks exactly at the threshold', (id, key, x) => {
    expect(ach(id).test(stats({ [key]: x - 1 }))).toBe(false)
    expect(ach(id).test(stats({ [key]: x }))).toBe(true)
  })
  it.each([['bench-1x', 'Bench press', 1], ['squat-1.5x', 'Squat', 1.5], ['deadlift-2x', 'Deadlift', 2]] as const)(
    '%s uses bodyweight ratio and is skipped without bodyweight', (id, name, x) => {
      const heaviest = (kg: number) => new Map([[exerciseId(name), kg]])
      expect(ach(id).test(stats({ heaviest: heaviest(100 * x) }))).toBe(false) // no bodyweight
      expect(ach(id).test(stats({ bodyweightKg: 80, heaviest: heaviest(80 * x - 0.5) }))).toBe(false)
      expect(ach(id).test(stats({ bodyweightKg: 80, heaviest: heaviest(80 * x) }))).toBe(true)
    })
  it('ids are unique', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
  })
})

describe('analyze + summarize', () => {
  const exercises: Exercise[] = [{ id: 'bench', name: 'Bench', muscleGroups: ['chest'], equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] }]
  const base = { exercises, weeklyGoal: 1, now: wkOf(1) }
  it('XP = sets + 50 per workout + 100 per PR', () => {
    const w1 = wk('w1', wkOf(0)), w2 = wk('w2', wkOf(0, 2))
    const s1 = st('w1', 0, 60, 5), s2 = st('w2', 0, 65, 5)
    const g = analyze({ ...base, workouts: [w1, w2], sets: [s1, s2] })
    // w1: 13 + 50. w2: 13 (325 -> 13) + 50 + one set PR (100) + no volume PR counted separately? volume 325 > 300 -> +100
    expect(g.xpByWorkout.get('w1')).toBe(63)
    expect(g.prs.sets.has(s2.id)).toBe(true)
    expect(g.xpByWorkout.get('w2')).toBe(13 + 50 + 100 + 100)
    expect(g.totalXp).toBe(63 + 263)
    expect(g.prCount).toBe(2)
  })
  it('summary reports only the new workout and unseen unlocks', () => {
    const w1 = wk('w1', wkOf(0)), w2 = wk('w2', wkOf(0, 2))
    const s1 = st('w1', 0, 60, 5), s2 = st('w2', 0, 65, 5)
    const before = analyze({ ...base, workouts: [w1], sets: [s1] })
    const after = analyze({ ...base, workouts: [w1, w2], sets: [s1, s2] })
    const sum = summarize(before, after, 'w2', [s1, s2], new Set(['first-workout']))
    expect(sum.xp).toBe(263)
    expect(sum.prs.map((p) => p.exerciseId)).toEqual(['bench', 'bench'])
    // each record carries the previous best, so the Finish screen can say "was -> now"
    const set = sum.prs[0].details
    expect(set.map((d) => d.kind)).toEqual(['e1rm', 'heaviest', 'repsAtWeight'])
    expect(set[1]).toEqual({ kind: 'heaviest', before: 60, after: 65 })
    expect(set[2]).toMatchObject({ before: 0, after: 5, weightKg: 65 })
    expect(sum.prs[1]).toMatchObject({ kinds: 'volume', details: [{ kind: 'workoutVolume', before: 300, after: 325 }] })
    expect(sum.unlocked).toContain('pr-1')
    expect(sum.unlocked).not.toContain('first-workout')
    expect(sum.levelBefore).toBe(0)
    expect(sum.levelAfter).toBe(2) // 326 XP >= 283
    // the Finish bar shows real progress inside the level (43 of 237 XP), not a full bar
    expect(sum.levelProgress).toEqual({ into: 43, span: 237, fraction: 43 / 237 })
  })
})
