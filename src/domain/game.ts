import { ACHIEVEMENTS, type Stats } from './achievements'
import { levelFor, type LevelInfo } from './level'
import { findPrs, type PrDetail, type PrResult } from './pr'
import { computeStreak, weekStart, type StreakInfo } from './streak'
import type { Exercise, PrKind, Workout, WorkoutSet } from './types'
import { PR_BONUS, WORKOUT_BONUS, effectiveLoad, setXp, volume } from './xp'

export interface GameInput {
  workouts: Workout[]
  sets: WorkoutSet[]
  exercises: Exercise[]
  bodyweightKg?: number
  weeklyGoal: number
  /** Days marked as rest (YYYY-MM-DD). They extend the day streak. */
  restDays?: string[]
  now: number
}

export interface GameState {
  totalXp: number
  level: LevelInfo
  streak: StreakInfo
  prs: PrResult
  prCount: number
  xpByWorkout: Map<string, number>
  stats: Stats
}

/** All game state is a pure function of the workout log and rest days. */
export function analyze(input: GameInput): GameState {
  const { workouts, sets, bodyweightKg } = input
  const ex = new Map(input.exercises.map((e) => [e.id, e]))
  const kindOf = (id: string) => ex.get(id)?.kind ?? 'weighted'
  const prs = findPrs(workouts, sets, ex, bodyweightKg)

  const xpByWorkout = new Map<string, number>()
  const wkVolume = new Map<string, number>()
  const weekMuscles = new Map<number, Set<string>>()
  const heaviest = new Map<string, number>()
  const exercisesSeen = new Set<string>()
  const started = new Map(workouts.map((w) => [w.id, w.startedAt]))
  let prCount = 0

  for (const w of workouts) xpByWorkout.set(w.id, WORKOUT_BONUS)
  const add = (wid: string, n: number) => xpByWorkout.set(wid, (xpByWorkout.get(wid) ?? 0) + n)

  for (const s of sets) {
    if (!started.has(s.workoutId)) continue
    add(s.workoutId, setXp(s, kindOf(s.exerciseId), bodyweightKg))
    if (prs.sets.has(s.id)) { add(s.workoutId, PR_BONUS); prCount++ }
    if (s.isWarmup) continue
    const load = effectiveLoad(s, kindOf(s.exerciseId), bodyweightKg)
    wkVolume.set(s.workoutId, (wkVolume.get(s.workoutId) ?? 0) + volume(load, s.reps))
    heaviest.set(s.exerciseId, Math.max(heaviest.get(s.exerciseId) ?? 0, s.weightKg))
    exercisesSeen.add(s.exerciseId)
    const wk = weekStart(started.get(s.workoutId)!)
    const set = weekMuscles.get(wk) ?? new Set<string>()
    ex.get(s.exerciseId)?.muscleGroups.forEach((m) => set.add(m))
    weekMuscles.set(wk, set)
  }
  for (const key of prs.volume) { add(key.split(':')[0], PR_BONUS); prCount++ }

  const totalXp = [...xpByWorkout.values()].reduce((a, b) => a + b, 0)
  const level = levelFor(totalXp)
  const streak = computeStreak(workouts.map((w) => w.startedAt), input.restDays ?? [], input.weeklyGoal, input.now)
  const vols = [...wkVolume.values()]
  const stats: Stats = {
    workouts: workouts.length, longestStreak: streak.longest, level: level.level, prCount, bodyweightKg, heaviest,
    muscleGroupsInWeek: Math.max(0, ...[...weekMuscles.values()].map((m) => m.size)),
    maxWorkoutVolumeKg: Math.max(0, ...vols), distinctExercises: exercisesSeen.size,
    totalVolumeKg: vols.reduce((a, b) => a + b, 0),
  }
  return { totalXp, level, streak, prs, prCount, xpByWorkout, stats }
}

export interface FinishSummary {
  workoutId: string
  xp: number
  prs: { exerciseId: string; kinds: PrKind[] | 'volume'; /** Old and new values per record. */ details: PrDetail[] }[]
  levelBefore: number
  levelAfter: number
  /** Progress inside the new level, for the bar on the Finish screen. */
  levelProgress?: { into: number; span: number; fraction: number }
  unlocked: string[]
  /** Weekly quests this workout completed, and medals it earned. Added by `finishWorkout`. */
  quests?: { id: string; title: string }[]
  medals?: string[]
}

/** What the Finish screen shows: the new workout's gains relative to the log without it. */
export function summarize(before: GameState, after: GameState, workoutId: string, sets: WorkoutSet[], alreadyUnlocked: Set<string>): FinishSummary {
  const prs: FinishSummary['prs'] = []
  const mine = sets.filter((s) => s.workoutId === workoutId)
  for (const s of mine) {
    const kinds = after.prs.sets.get(s.id)
    if (kinds) prs.push({ exerciseId: s.exerciseId, kinds, details: after.prs.details.get(s.id) ?? [] })
  }
  for (const key of after.prs.volume) {
    const [wid, exerciseId] = key.split(':')
    if (wid === workoutId) prs.push({ exerciseId, kinds: 'volume', details: [after.prs.volumeDetail.get(key)!] })
  }
  return {
    workoutId, prs,
    xp: after.xpByWorkout.get(workoutId) ?? 0,
    levelBefore: before.level.level, levelAfter: after.level.level,
    levelProgress: { into: after.level.into, span: after.level.span, fraction: after.level.fraction },
    unlocked: ACHIEVEMENTS.filter((a) => a.test(after.stats) && !alreadyUnlocked.has(a.id)).map((a) => a.id),
  }
}
