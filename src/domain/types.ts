export type ExerciseKind = 'weighted' | 'bodyweight' | 'assisted'
export type Source = 'app' | 'strong' | 'hevy'

export interface Exercise {
  id: string
  name: string
  muscleGroups: string[]
  equipment: string
  kind: ExerciseKind
  isCustom: boolean
  aliases: string[]
}

export interface Workout {
  id: string
  startedAt: number // epoch ms
  endedAt: number
  name: string
  notes: string
  source: Source
}

export interface WorkoutSet {
  id: string
  workoutId: string
  exerciseId: string
  order: number
  weightKg: number
  reps: number
  rpe?: number
  isWarmup: boolean
  completedAt: number
}

export interface Template {
  id: string
  name: string
  exercises: { exerciseId: string; targetSets: number; targetReps: number }[]
}

export interface Settings {
  unit: 'kg' | 'lb'
  weeklyGoal: number
  restDefaultSec: number
  bodyweightKg?: number
  lastBackupAt?: number
  installHintDismissed?: boolean
}

export interface Unlock {
  achievementId: string
  unlockedAt: number
}

export type PrKind = 'e1rm' | 'heaviest' | 'repsAtWeight' | 'workoutVolume'
