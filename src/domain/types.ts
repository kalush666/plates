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
  /** Thumbnail file name under /ex/, when we have a licensed photo for it. */
  image?: string
  /** How-to steps, from the bundled exercise library. */
  steps?: string[]
  category?: string
  /** Rest after a set of this exercise, in seconds. Missing = use the default from Settings. */
  restSec?: number
}

export interface Workout {
  id: string
  startedAt: number // epoch ms
  endedAt: number
  name: string
  notes: string
  /** Note per exercise id for this workout ("seat 4, grip narrow"). Optional: older rows have none. */
  exerciseNotes?: Record<string, string>
  source: Source
}

/** Warm-up earns no XP and no records; drop and failure sets count like normal working sets. */
export type SetType = 'normal' | 'warmup' | 'drop' | 'failure'

export interface WorkoutSet {
  id: string
  workoutId: string
  exerciseId: string
  order: number
  weightKg: number
  reps: number
  rpe?: number
  /** Authoritative for the XP and record rules: warm-up sets are skipped everywhere. */
  isWarmup: boolean
  /** Drop and failure marks (warm-up is `isWarmup`). Missing = normal. */
  setType?: SetType
  /** Free text such as "left shoulder pinched". */
  note?: string
  /** Quick tags from `QUICK_TAGS`. */
  tags?: string[]
  /** Superset or circuit: exercises next to each other that share a groupId are done in rotation. Unknown to CSV. */
  groupId?: string
  completedAt: number
}

export interface Template {
  id: string
  name: string
  exercises: { exerciseId: string; targetSets: number; targetReps: number; /** Low end of a rep range from an imported plan; targetReps is the top. */ repsMin?: number; groupId?: string }[]
}

export interface Settings {
  unit: 'kg' | 'lb'
  weeklyGoal: number
  restDefaultSec: number
  bodyweightKg?: number
  lastBackupAt?: number
  installHintDismissed?: boolean
  /** Routine id (or null = rest/none) for each weekday, index 0 = Sunday. */
  schedule?: (string | null)[]
  /** Show the next-weight hint chip while logging. On unless set to false. */
  suggestions?: boolean
  /** Show the RPE chips under each set while logging. Off by default. */
  showRpe?: boolean
  /** Start (YYYY-MM-DD) of the week whose recap card was dismissed on Home. */
  recapDismissed?: string
  /** Plate calculator: bar weight and plate sizes per display unit (values in that unit). */
  plateKit?: Partial<Record<'kg' | 'lb', { bar: number; plates: number[] }>>
  /** Optional lock-screen rest alert through the owner's own push Worker. Absent or `enabled: false` = the app makes no network calls. Never backed up. */
  restPush?: RestPushSettings
}

export interface RestPushSettings {
  enabled: boolean
  /** https URL of the deployed Worker (docs: workers/rest-push/README.md). */
  workerUrl: string
}

/** A day marked as rest. Counts toward the day streak. */
export interface RestDay {
  date: string // YYYY-MM-DD, local
}

/** One-off routine choice for a date; overrides the weekly schedule. */
export interface Plan {
  date: string // YYYY-MM-DD, local
  templateId: string | null // null = rest/none for that date
}

/** One day in the body log. Weight in kg, measurements in cm (display converts). Any field may be missing. */
export interface BodyEntry {
  date: string // YYYY-MM-DD, local; one entry per day
  weightKg?: number
  waistCm?: number
  chestCm?: number
  hipsCm?: number
  armCm?: number
  thighCm?: number
}

export interface Unlock {
  achievementId: string
  unlockedAt: number
}

export type PrKind = 'e1rm' | 'heaviest' | 'repsAtWeight' | 'workoutVolume'
