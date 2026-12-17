import Dexie, { type EntityTable } from 'dexie'
import type { DraftWorkout } from '../domain/logger'
import type { BodyEntry, Exercise, Plan, RestDay, Settings, Template, Unlock, Workout, WorkoutSet } from '../domain/types'

/** Single-row table holding the in-progress workout so it survives reloads. */
export interface Draft extends DraftWorkout {
  id: 'current'
}

export const DEFAULT_SETTINGS: Settings = { unit: 'kg', weeklyGoal: 3, restDefaultSec: 90 }

export class PlatesDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  sets!: EntityTable<WorkoutSet, 'id'>
  templates!: EntityTable<Template, 'id'>
  settings!: EntityTable<Settings & { id: 'main' }, 'id'>
  unlocks!: EntityTable<Unlock, 'achievementId'>
  draft!: EntityTable<Draft, 'id'>
  restDays!: EntityTable<RestDay, 'date'>
  plan!: EntityTable<Plan, 'date'>
  body!: EntityTable<BodyEntry, 'date'>

  constructor(name = 'plates') {
    super(name)
    this.version(1).stores({
      exercises: 'id, name, *aliases',
      workouts: 'id, startedAt',
      sets: 'id, workoutId, exerciseId, completedAt, [exerciseId+completedAt]',
      templates: 'id',
      settings: 'id',
      unlocks: 'achievementId',
      draft: 'id',
    })
    this.version(2).stores({ restDays: 'date', plan: 'date' })
    // v3: optional `restSec` on exercises and new settings fields (showRpe, plateKit). No index changes; rows need no rewrite.
    this.version(3).stores({})
    // v4: sets carry `setType` (optional `note` and `tags`). Existing sets get 'warmup' or 'normal' from `isWarmup`, in the log and in the draft.
    this.version(4).stores({}).upgrade(async (tx) => {
      const typed = (s: { isWarmup?: boolean; setType?: string }) => { if (!s.setType) s.setType = s.isWarmup ? 'warmup' : 'normal' }
      await tx.table('sets').toCollection().modify(typed)
      await tx.table('draft').toCollection().modify((d: { sets?: { isWarmup?: boolean; setType?: string }[] }) => d.sets?.forEach(typed))
    })
    // v5: optional `groupId` on sets and routine entries (supersets and circuits). No index change; rows need no rewrite.
    this.version(5).stores({})
    // v6: `body` table, one row per day (weight and measurements). Starts empty; no rewrite of old rows.
    this.version(6).stores({ body: 'date' })
    // v7: optional `exerciseNotes` on workouts and the draft's workout (a note per exercise). No index change; rows need no rewrite.
    this.version(7).stores({})
  }
}

export const db = new PlatesDB()

export async function getSettings(d: PlatesDB = db): Promise<Settings> {
  const row = await d.settings.get('main')
  return row ?? DEFAULT_SETTINGS
}

export async function saveSettings(patch: Partial<Settings>, d: PlatesDB = db): Promise<void> {
  const cur = await getSettings(d)
  await d.settings.put({ ...cur, ...patch, id: 'main' })
}
