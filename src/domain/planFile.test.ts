import { describe, expect, it } from 'vitest'
import mine from '../../fixtures/my-split.plan.json'
import { SEED_EXERCISES } from './seedExercises'
import { inferExercise, parsePlanFile, PlanFileError, resolvePlanFile } from './planFile'

const file = (over: object = {}) => JSON.stringify({
  format: 'plates-plan', version: 1,
  routines: [{ name: 'A', exercises: [{ name: 'Bench press', sets: 3, repsMin: 5, repsMax: 8 }] }],
  schedule: ['A', null, null, null, null, null, null], ...over,
})
const ids = () => { let n = 0; return () => `id${n++}` }
const bad = (text: string) => { try { parsePlanFile(text) } catch (e) { return e instanceof PlanFileError ? e.message : 'other' } return 'ok' }

describe('parsePlanFile', () => {
  it('accepts a valid file and the owner plan', () => {
    expect(parsePlanFile(file()).routines[0].exercises[0].repsMax).toBe(8)
    expect(parsePlanFile(JSON.stringify(mine)).routines).toHaveLength(7)
  })
  it.each([
    ['not json', 'not a JSON'],
    [JSON.stringify({ format: 'other' }), 'not a Plates plan'],
    [file({ version: 2 }), 'version 2'],
    [file({ routines: [] }), '1 to 30 routines'],
    [file({ schedule: ['A'] }), '7 entries'],
    [file({ schedule: ['B', null, null, null, null, null, null] }), 'not in the file'],
    [file({ routines: [{ name: 'A', exercises: [{ name: 'X', sets: 0, repsMax: 5 }] }] }), 'sets must be'],
    [file({ routines: [{ name: 'A', exercises: [{ name: 'X', sets: 3, repsMin: 9, repsMax: 5 }] }] }), 'repsMin'],
    [file({ routines: [{ name: 'A', exercises: [{ name: 'X', sets: 3, repsMax: 5, restSec: 2 }] }] }), 'restSec'],
    [file({ routines: [{ name: 'A', exercises: [{ name: 'X', sets: 3, repsMax: 5, superset: 'a' }] }] }), 'superset "a"'],
    [file({ routines: [{ name: 'A', exercises: [{ name: 'X', sets: 3, repsMax: 5 }] }, { name: 'a', exercises: [{ name: 'X', sets: 3, repsMax: 5 }] }] }), 'Two routines'],
  ])('rejects %#', (text, part) => { expect(bad(text)).toContain(part) })
})

describe('inferExercise', () => {
  it('guesses muscle and equipment from the name', () => {
    expect(inferExercise('Overhead cable triceps extension')).toMatchObject({ muscleGroups: ['triceps'], equipment: 'cable' })
    expect(inferExercise('Chest-supported row')).toMatchObject({ muscleGroups: ['back'], equipment: 'machine' })
    expect(inferExercise('Zorp')).toMatchObject({ muscleGroups: [], equipment: 'other', kind: 'weighted' })
  })
})

describe('resolvePlanFile', () => {
  it('maps names via aliases, makes unknown ones custom, groups supersets, keeps the range', () => {
    const f = parsePlanFile(JSON.stringify({ format: 'plates-plan', version: 1, schedule: [null, 'A', null, null, null, null, null], routines: [{ name: 'A', exercises: [
      { name: 'incline db press', sets: 3, repsMin: 6, repsMax: 10, restSec: 120 },
      { name: 'Zercher carry', sets: 2, repsMax: 12 },
      { name: 'Barbell curl', sets: 3, repsMax: 12, superset: 'x' },
      { name: 'Triceps pushdown', sets: 3, repsMax: 12, superset: 'x' },
    ] }] }))
    const r = resolvePlanFile(f, SEED_EXERCISES, ids())
    const [a, b, c, d] = r.routines[0].exercises
    expect(a).toMatchObject({ exerciseId: 'ex-incline-dumbbell-press', targetReps: 10, repsMin: 6 })
    expect(r.newExercises).toHaveLength(1)
    expect(b.exerciseId).toBe(r.newExercises[0].id)
    expect(c.groupId).toBeDefined(); expect(c.groupId).toBe(d.groupId); expect(a.groupId).toBeUndefined()
    expect(r.restUpdates).toEqual([{ exerciseId: 'ex-incline-dumbbell-press', restSec: 120 }])
    expect(r.schedule).toEqual([null, r.routines[0].id, null, null, null, null, null])
  })
  it('refuses the same exercise twice in one routine', () => {
    const f = parsePlanFile(file({ routines: [{ name: 'A', exercises: [{ name: 'Bench press', sets: 3, repsMax: 5 }, { name: 'bench', sets: 3, repsMax: 5 }] }] }))
    expect(() => resolvePlanFile(f, SEED_EXERCISES, ids())).toThrow('twice')
  })
})
