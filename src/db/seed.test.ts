import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { createCustomExercise, ensureSeed } from './seed'
import { PlatesDB } from './schema'

let n = 0
const fresh = () => new PlatesDB(`seed${n++}`)

describe('ensureSeed', () => {
  it('seeds an empty db and is idempotent', async () => {
    const d = fresh()
    await ensureSeed(d)
    await ensureSeed(d)
    expect(await d.exercises.count()).toBe(SEED_EXERCISES.length)
  })
  it('upgrades an old install without touching existing or custom rows', async () => {
    const d = fresh()
    await d.exercises.add({ ...SEED_EXERCISES[0], aliases: ['my alias'] }) // old install, user-edited
    const id = await createCustomExercise({ name: '  Zercher squat ', muscleGroups: ['quads'], equipment: 'barbell', kind: 'weighted' }, d)
    await ensureSeed(d)
    expect(await d.exercises.count()).toBe(SEED_EXERCISES.length + 1)
    expect((await d.exercises.get(SEED_EXERCISES[0].id))?.aliases).toEqual(['my alias'])
    expect(await d.exercises.get(id)).toMatchObject({ name: 'Zercher squat', isCustom: true })
  })
})
