import type { Exercise, WorkoutSet } from './types'

/** Muscle groups worked by the working (non-warm-up) sets, in the order the exercises first appear. */
export function musclesOfSets(sets: WorkoutSet[], exercises: Exercise[]): string[] {
  const byId = new Map(exercises.map((e) => [e.id, e]))
  const out = new Set<string>()
  for (const s of [...sets].sort((a, b) => a.order - b.order)) {
    if (s.isWarmup) continue
    byId.get(s.exerciseId)?.muscleGroups.forEach((m) => out.add(m))
  }
  return [...out]
}
