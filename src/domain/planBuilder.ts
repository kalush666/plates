import { normalize } from './exercises'
import type { Routine } from './routines'
import type { Exercise } from './types'

export type Goal = 'strength' | 'muscle' | 'general'
export type Experience = 'beginner' | 'intermediate'
export type Gear = 'gym' | 'dumbbells' | 'bodyweight'
export interface PlanAnswers { days: 2 | 3 | 4 | 5 | 6; goal: Goal; experience: Experience; gear: Gear }
export interface Plan { routines: Routine[]; schedule: (string | null)[] }

type Focus = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full'

/** Candidate exercise names per slot, best first. The first one the user's gear allows is used. */
const PUSH = [
  ['Bench press', 'Dumbbell bench press', 'Push-up'],
  ['Overhead press', 'Dumbbell shoulder press', 'Push-up'],
  ['Incline dumbbell press', 'Incline bench press', 'Dip'],
  ['Lateral raise', 'Cable lateral raise'],
  ['Triceps pushdown', 'Overhead triceps extension', 'Bench dip'],
]
const PULL = [
  ['Barbell row', 'Dumbbell row', 'Inverted row'],
  ['Lat pulldown', 'Pull-up', 'Chin-up', 'Inverted row'],
  ['Seated cable row', 'Dumbbell row', 'Inverted row'],
  ['Face pull', 'Rear delt fly', 'Back extension'],
  ['Barbell curl', 'Dumbbell curl', 'Chin-up'],
]
const LEGS = [
  ['Squat', 'Goblet squat', 'Bulgarian split squat', 'Lunge'],
  ['Romanian deadlift', 'Glute bridge'],
  ['Leg press', 'Walking lunge', 'Step-up'],
  ['Lying leg curl', 'Glute bridge', 'Back extension'],
  ['Standing calf raise', 'Seated calf raise'],
]
const CORE = [['Plank', 'Hanging leg raise', 'Crunch']]

const SLOTS: Record<Focus, string[][]> = {
  push: [...PUSH, ...CORE],
  pull: [...PULL, ...CORE],
  legs: [...LEGS, ...CORE],
  upper: [PUSH[0], PULL[0], PUSH[1], PULL[1], PUSH[4], PULL[4]],
  lower: [LEGS[0], LEGS[1], LEGS[2], LEGS[3], LEGS[4], ...CORE],
  full: [LEGS[0], PUSH[0], PULL[0], PUSH[1], LEGS[1], ...CORE],
}
const TITLE: Record<Focus, string> = { push: 'Push day', pull: 'Pull day', legs: 'Leg day', upper: 'Upper body', lower: 'Lower body', full: 'Full body' }

/** Training weekdays, Sunday = 0. */
const WEEKDAYS: Record<PlanAnswers['days'], number[]> = { 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6] }

export function splitFor(a: PlanAnswers): Focus[] {
  switch (a.days) {
    case 2: return ['full', 'full']
    case 3: return a.experience === 'beginner' ? ['full', 'full', 'full'] : ['push', 'pull', 'legs']
    case 4: return ['upper', 'lower', 'upper', 'lower']
    case 5: return ['push', 'pull', 'legs', 'upper', 'lower']
    case 6: return ['push', 'pull', 'legs', 'push', 'pull', 'legs']
  }
}

// Bodyweight gear may still use these (no load needed, or a household weight).
const FREE = new Set(['Lunge', 'Walking lunge', 'Step-up', 'Bulgarian split squat'])
function allowed(e: Exercise, gear: Gear): boolean {
  if (gear === 'gym') return true
  if (gear === 'dumbbells') return ['dumbbell', 'bodyweight', 'kettlebell', 'other'].includes(e.equipment)
  return ['bodyweight', 'other'].includes(e.equipment) || FREE.has(e.name)
}

const REPS: Record<Goal, number> = { strength: 5, muscle: 10, general: 8 }

/** Routines and a weekly schedule from four answers. Pure: same answers and library give the same plan. */
export function buildPlan(a: PlanAnswers, library: Exercise[], newId: () => string): Plan {
  const byName = new Map(library.map((e) => [normalize(e.name), e]))
  const split = splitFor(a)
  const total = new Map<Focus, number>()
  split.forEach((f) => total.set(f, (total.get(f) ?? 0) + 1))
  const seen = new Map<Focus, number>()
  const routines: Routine[] = []

  for (const focus of split) {
    const k = seen.get(focus) ?? 0
    seen.set(focus, k + 1)
    const used = new Set<string>()
    const exercises: Routine['exercises'] = []
    SLOTS[focus].forEach((names, slot) => {
      // Repeat days rotate the candidates so day B is not a copy of day A.
      const order = [...names.slice(k % names.length), ...names.slice(0, k % names.length)]
      const pick = order.map((n) => byName.get(normalize(n))).find((e): e is Exercise => !!e && allowed(e, a.gear) && !used.has(e.id))
      if (!pick) return
      used.add(pick.id)
      const main = slot < 2
      exercises.push({
        exerciseId: pick.id,
        targetSets: main && a.experience === 'intermediate' ? 4 : 3,
        targetReps: pick.muscleGroups[0] === 'core' ? 10 : main ? REPS[a.goal] : Math.min(15, REPS[a.goal] + 2),
      })
    })
    const letter = total.get(focus)! > 1 ? ` ${String.fromCharCode(65 + k)}` : ''
    routines.push({ id: newId(), name: `${TITLE[focus]}${letter}`, exercises })
  }

  const schedule: (string | null)[] = Array(7).fill(null)
  WEEKDAYS[a.days].forEach((day, i) => { schedule[day] = routines[i].id })
  return { routines, schedule }
}
