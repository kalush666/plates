import { MUSCLE_GROUPS, exerciseId } from './seedExercises'

/** Everything achievements need, derived from the workout log by `analyze`. */
export interface Stats {
  workouts: number
  longestStreak: number
  level: number
  prCount: number
  bodyweightKg?: number
  /** Heaviest working-set weight (kg) per exercise id. */
  heaviest: Map<string, number>
  /** Most distinct muscle groups trained in any single Mon-Sun week. */
  muscleGroupsInWeek: number
  maxWorkoutVolumeKg: number
  distinctExercises: number
  totalVolumeKg: number
}

export interface Achievement {
  id: string
  name: string
  description: string
  /** Shown while locked when the rule cannot be evaluated yet. */
  needsBodyweight?: boolean
  test: (s: Stats) => boolean
}

const ratio = (name: string, x: number) => (s: Stats) =>
  s.bodyweightKg !== undefined && (s.heaviest.get(exerciseId(name)) ?? 0) >= x * s.bodyweightKg

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-workout', name: 'First rep', description: 'Finish your first workout', test: (s) => s.workouts >= 1 },
  { id: 'workouts-10', name: 'Regular', description: 'Finish 10 workouts', test: (s) => s.workouts >= 10 },
  { id: 'workouts-50', name: 'Fixture', description: 'Finish 50 workouts', test: (s) => s.workouts >= 50 },
  { id: 'workouts-100', name: 'Centurion', description: 'Finish 100 workouts', test: (s) => s.workouts >= 100 },
  { id: 'streak-4', name: 'Month of Mondays', description: 'Hit your weekly goal 4 weeks in a row', test: (s) => s.longestStreak >= 4 },
  { id: 'streak-12', name: 'Quarter', description: 'Hit your weekly goal 12 weeks in a row', test: (s) => s.longestStreak >= 12 },
  { id: 'streak-26', name: 'Half year', description: 'Hit your weekly goal 26 weeks in a row', test: (s) => s.longestStreak >= 26 },
  { id: 'bench-1x', name: 'Bench your weight', description: 'Bench press 1x bodyweight', needsBodyweight: true, test: ratio('Bench press', 1) },
  { id: 'squat-1.5x', name: 'Squat and a half', description: 'Squat 1.5x bodyweight', needsBodyweight: true, test: ratio('Squat', 1.5) },
  { id: 'deadlift-2x', name: 'Double up', description: 'Deadlift 2x bodyweight', needsBodyweight: true, test: ratio('Deadlift', 2) },
  { id: 'all-muscles', name: 'Whole body', description: 'Train every muscle group in one week', test: (s) => s.muscleGroupsInWeek >= MUSCLE_GROUPS.length },
  { id: 'ten-tonnes', name: 'Ten tonnes', description: 'Lift 10 t in one workout', test: (s) => s.maxWorkoutVolumeKg >= 10_000 },
  { id: 'pr-1', name: 'Record breaker', description: 'Set your first PR', test: (s) => s.prCount >= 1 },
  { id: 'pr-10', name: 'Ten records', description: 'Set 10 PRs', test: (s) => s.prCount >= 10 },
  { id: 'pr-50', name: 'Fifty records', description: 'Set 50 PRs', test: (s) => s.prCount >= 50 },
  { id: 'level-5', name: 'Level 5', description: 'Reach level 5', test: (s) => s.level >= 5 },
  { id: 'level-10', name: 'Level 10', description: 'Reach level 10', test: (s) => s.level >= 10 },
  { id: 'variety-10', name: 'Variety', description: 'Log 10 different exercises', test: (s) => s.distinctExercises >= 10 },
  { id: 'variety-25', name: 'Well rounded', description: 'Log 25 different exercises', test: (s) => s.distinctExercises >= 25 },
  { id: 'volume-100t', name: '100 tonnes', description: 'Lift 100 t in total', test: (s) => s.totalVolumeKg >= 100_000 },
  { id: 'volume-1000t', name: '1000 tonnes', description: 'Lift 1000 t in total', test: (s) => s.totalVolumeKg >= 1_000_000 },
]

export const achievedIds = (s: Stats) => ACHIEVEMENTS.filter((a) => a.test(s)).map((a) => a.id)
