import { describe, expect, it } from 'vitest'
import { groupByLetter, recentExercises, searchExercises, validateCustomName } from './exercises'
import type { Exercise } from './types'
import { SEED_EXERCISES, MUSCLE_GROUPS, EQUIPMENT } from './seedExercises'

describe('seed data', () => {
  it('has ~80 exercises with unique ids and names', () => {
    expect(SEED_EXERCISES.length).toBeGreaterThanOrEqual(80)
    expect(new Set(SEED_EXERCISES.map((e) => e.id)).size).toBe(SEED_EXERCISES.length)
    expect(new Set(SEED_EXERCISES.map((e) => e.name.toLowerCase())).size).toBe(SEED_EXERCISES.length)
  })
  it('uses only known muscle groups and equipment', () => {
    for (const e of SEED_EXERCISES) {
      expect(e.muscleGroups.length, e.name).toBeGreaterThan(0)
      for (const m of e.muscleGroups) expect(MUSCLE_GROUPS as readonly string[], `${e.name}: ${m}`).toContain(m)
      expect(EQUIPMENT as readonly string[], e.name).toContain(e.equipment)
    }
  })
  it('covers every muscle group (needed for the variety achievement)', () => {
    const covered = new Set(SEED_EXERCISES.flatMap((e) => e.muscleGroups))
    for (const m of MUSCLE_GROUPS) expect(covered.has(m), m).toBe(true)
  })
  it('keeps the Phase 2 starter ids stable', () => {
    const ids = SEED_EXERCISES.map((e) => e.id)
    for (const id of ['ex-bench-press', 'ex-squat', 'ex-deadlift', 'ex-pull-up', 'ex-dumbbell-curl']) expect(ids).toContain(id)
  })
})

describe('searchExercises', () => {
  const find = (q: string, m?: string) => searchExercises(SEED_EXERCISES, q, m).map((e) => e.name)
  it('returns everything, sorted, for an empty query', () => {
    expect(find('')).toHaveLength(SEED_EXERCISES.length)
  })
  it('matches case-insensitively and ignores punctuation', () => {
    expect(find('PULL UP')).toContain('Pull-up')
    expect(find('pullup')).toContain('Pull-up') // via alias
  })
  it('matches aliases', () => {
    expect(find('rdl')).toEqual(['Romanian deadlift'])
  })
  it('requires every word to match', () => {
    expect(find('incline dumbbell')).toEqual(expect.arrayContaining(['Incline dumbbell press', 'Incline dumbbell curl']))
    expect(find('incline zzz')).toEqual([])
  })
  it('ranks name-prefix matches first', () => {
    expect(find('squat')[0]).toBe('Squat')
  })
  it('filters by muscle group', () => {
    const r = searchExercises(SEED_EXERCISES, '', 'calves')
    expect(r.map((e) => e.name)).toEqual(['Seated calf raise', 'Standing calf raise'])
  })
})

describe('validateCustomName', () => {
  it('rejects empty, too long, and duplicates (name or alias, any case)', () => {
    expect(validateCustomName('  ', SEED_EXERCISES)).toBeTruthy()
    expect(validateCustomName('x'.repeat(61), SEED_EXERCISES)).toBeTruthy()
    expect(validateCustomName('BENCH PRESS', SEED_EXERCISES)).toBeTruthy()
    expect(validateCustomName('ohp', SEED_EXERCISES)).toBeTruthy()
  })
  it('accepts a new name', () => {
    expect(validateCustomName('Zercher squat', SEED_EXERCISES)).toBeNull()
  })
})

describe('picker helpers', () => {
  const mk = (id: string, name: string, equipment = 'barbell'): Exercise => ({ id, name, muscleGroups: ['chest'], equipment, kind: 'weighted', isCustom: false, aliases: [] })
  const list = [mk('a', 'Bench press'), mk('b', 'Dumbbell fly', 'dumbbell'), mk('c', 'arnold press', 'dumbbell'), mk('d', '3/4 sit-up', 'bodyweight')]
  it('filters by equipment', () => {
    expect(searchExercises(list, '', undefined, 'dumbbell').map((e) => e.id)).toEqual(['c', 'b'])
  })
  it('recents are distinct, newest first, capped, and skip unknown ids', () => {
    expect(recentExercises(['b', 'b', 'zz', 'a', 'b', 'c'], list, 2).map((e) => e.id)).toEqual(['b', 'a'])
  })
  it('groups by first letter, # last', () => {
    expect(groupByLetter([...list].sort((x, y) => x.name.localeCompare(y.name))).map((g) => g.letter)).toEqual(['A', 'B', 'D', '#'])
  })
})
