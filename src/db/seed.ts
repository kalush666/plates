import type { Exercise } from '../domain/types'
import { db, type PlatesDB } from './schema'

// Minimal starter set so logging works; Phase 3 replaces this with ~80 exercises.
const STARTER: [string, string[], string, Exercise['kind']][] = [
  ['Bench press', ['chest', 'triceps'], 'barbell', 'weighted'],
  ['Squat', ['quads', 'glutes'], 'barbell', 'weighted'],
  ['Deadlift', ['back', 'hamstrings'], 'barbell', 'weighted'],
  ['Overhead press', ['shoulders', 'triceps'], 'barbell', 'weighted'],
  ['Barbell row', ['back', 'biceps'], 'barbell', 'weighted'],
  ['Pull-up', ['back', 'biceps'], 'bodyweight', 'bodyweight'],
  ['Push-up', ['chest', 'triceps'], 'bodyweight', 'bodyweight'],
  ['Dumbbell curl', ['biceps'], 'dumbbell', 'weighted'],
]

export async function seedIfEmpty(d: PlatesDB = db): Promise<void> {
  if (await d.exercises.count()) return
  await d.exercises.bulkAdd(
    STARTER.map(([name, muscleGroups, equipment, kind]) => ({
      id: `ex-${name.toLowerCase().replace(/\W+/g, '-')}`, name, muscleGroups, equipment, kind, isCustom: false, aliases: [],
    })),
  )
}
