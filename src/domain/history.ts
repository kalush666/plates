import { e1rm, findPrs } from './pr'
import { setNoteText, setTypeOf } from './setTypes'
import type { Exercise, PrKind, SetType, Workout, WorkoutSet } from './types'
import { effectiveLoad, volume } from './xp'

export interface HistorySet { id: string; weightKg: number; reps: number; rpe?: number; isWarmup: boolean; setType: SetType; note?: string; prs: PrKind[] }

export interface HistorySession {
  workoutId: string
  startedAt: number
  name: string
  /** The note written for this exercise in that workout. */
  note?: string
  sets: HistorySet[]
  /** Heaviest working load and total working volume (kg) of the session. */
  topKg: number
  volumeKg: number
  /** This session set the best-workout-volume record. */
  volumePr: boolean
}

export interface Best { value: number; weightKg: number; reps: number; t: number }

export interface ExerciseRecords {
  /** Best estimated 1RM, heaviest load, most reps in one set, and best single-workout volume (kg). */
  e1rm?: Best
  heaviest?: Best
  mostReps?: Best
  volume?: { value: number; t: number }
}

export interface ExerciseHistory { sessions: HistorySession[]; records: ExerciseRecords }

/**
 * Everything a past-sessions screen needs for one exercise: sessions newest first (sets in logged order),
 * PR flags per set as they happened, and all-time bests. Warm-ups are listed but never count toward bests.
 */
export function exerciseHistory(
  workouts: Pick<Workout, 'id' | 'startedAt' | 'name' | 'exerciseNotes'>[], sets: WorkoutSet[], exercise: Pick<Exercise, 'id' | 'kind'>, bodyweightKg?: number,
): ExerciseHistory {
  const byId = new Map(workouts.map((w) => [w.id, w]))
  const mine = sets.filter((s) => s.exerciseId === exercise.id && byId.has(s.workoutId))
  const prs = findPrs(workouts, mine, new Map([[exercise.id, exercise]]), bodyweightKg)
  const records: ExerciseRecords = {}
  const better = (cur: Best | undefined, value: number, s: WorkoutSet, t: number): Best | undefined =>
    value > 0 && (!cur || value > cur.value) ? { value, weightKg: s.weightKg, reps: s.reps, t } : cur

  const groups = new Map<string, WorkoutSet[]>()
  for (const s of mine) groups.set(s.workoutId, [...(groups.get(s.workoutId) ?? []), s])

  const sessions: HistorySession[] = []
  for (const [wid, list] of groups) {
    const w = byId.get(wid)!
    const ordered = [...list].sort((a, b) => a.order - b.order)
    let topKg = 0, volumeKg = 0
    for (const s of ordered) {
      if (s.isWarmup) continue
      const load = effectiveLoad(s, exercise.kind, bodyweightKg)
      topKg = Math.max(topKg, load)
      volumeKg += volume(load, s.reps)
      records.e1rm = better(records.e1rm, e1rm(load, s.reps), s, w.startedAt)
      records.heaviest = better(records.heaviest, load, s, w.startedAt)
      records.mostReps = better(records.mostReps, s.reps, s, w.startedAt)
    }
    if (volumeKg > 0 && (!records.volume || volumeKg > records.volume.value)) records.volume = { value: volumeKg, t: w.startedAt }
    sessions.push({
      workoutId: wid, startedAt: w.startedAt, name: w.name, topKg,
      ...(w.exerciseNotes?.[exercise.id]?.trim() ? { note: w.exerciseNotes[exercise.id] } : {}), volumeKg,
      volumePr: prs.volume.has(`${wid}:${exercise.id}`),
      sets: ordered.map((s) => ({
        id: s.id, weightKg: s.weightKg, reps: s.reps, isWarmup: s.isWarmup, setType: setTypeOf(s), prs: prs.sets.get(s.id) ?? [],
        ...(setNoteText(s) ? { note: setNoteText(s) } : {}),
        ...(s.rpe ? { rpe: s.rpe } : {}),
      })),
    })
  }
  sessions.sort((a, b) => b.startedAt - a.startedAt)
  return { sessions, records }
}
