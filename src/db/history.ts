import { exerciseHistory, type ExerciseHistory } from '../domain/history'
import { exerciseSeries, type Point } from '../domain/progress'
import type { Exercise } from '../domain/types'
import { db, getSettings, type PlatesDB } from './schema'

export interface ExerciseHistoryData extends ExerciseHistory { exercise?: Exercise; unit: 'kg' | 'lb'; e1rmSeries: Point[] }

/** Read-only: every logged session of one exercise, its records, and the e1RM series for the chart. */
export async function loadExerciseHistory(exerciseId: string, d: PlatesDB = db): Promise<ExerciseHistoryData> {
  const [exercise, sets, settings] = await Promise.all([d.exercises.get(exerciseId), d.sets.where('exerciseId').equals(exerciseId).toArray(), getSettings(d)])
  const workouts = (await d.workouts.bulkGet([...new Set(sets.map((s) => s.workoutId))])).flatMap((w) => (w ? [w] : []))
  const kind = exercise?.kind ?? 'weighted'
  return {
    ...exerciseHistory(workouts, sets, { id: exerciseId, kind }, settings.bodyweightKg),
    exercise, unit: settings.unit,
    e1rmSeries: exerciseSeries(workouts, sets, exerciseId, kind, 'e1rm', settings.bodyweightKg),
  }
}
