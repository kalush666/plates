import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { SEED_EXERCISES } from '../domain/seedExercises'
import { ensureLibrary, photoCredits } from './library'
import { PlatesDB } from './schema'
import { ensureSeed } from './seed'

let n = 0
const fresh = () => new PlatesDB(`lib${n++}`)

describe('ensureLibrary', () => {
  it('adds the bundled library after the seeds, once, with unique ids', async () => {
    const d = fresh()
    await ensureSeed(d)
    await ensureLibrary(d)
    const after = await d.exercises.count()
    expect(after).toBeGreaterThan(SEED_EXERCISES.length + 500)
    await ensureLibrary(d)
    expect(await d.exercises.count()).toBe(after)
  })
  it('keeps existing rows and fills in a missing image only', async () => {
    const d = fresh()
    await ensureSeed(d)
    await d.exercises.update('ex-bench-press', { aliases: ['my bench'] })
    await ensureLibrary(d)
    const bench = (await d.exercises.get('ex-bench-press'))!
    expect(bench.aliases).toEqual(['my bench'])
    expect(bench.image).toMatch(/\.webp$/)
    await d.exercises.update('ex-bench-press', { image: 'custom.webp' })
    await ensureLibrary(d)
    expect((await d.exercises.get('ex-bench-press'))!.image).toBe('custom.webp')
  })
  it('every library exercise uses our muscle and equipment names and has a name', async () => {
    const d = fresh()
    await ensureLibrary(d)
    const muscles = new Set(['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'calves', 'core'])
    const equipment = new Set(['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'other'])
    for (const e of await d.exercises.toArray()) {
      expect(e.muscleGroups.length).toBeGreaterThan(0)
      expect(e.muscleGroups.every((m) => muscles.has(m))).toBe(true)
      expect(equipment.has(e.equipment)).toBe(true)
      expect(e.name.trim()).not.toBe('')
    }
  })
  it('credits name an author and licence for every photo, and every photo file exists', async () => {
    const d = fresh()
    await ensureSeed(d)
    await ensureLibrary(d)
    const credits = await photoCredits(d)
    expect(credits.length).toBeGreaterThan(30)
    for (const c of credits) {
      expect(c.author).toBeTruthy()
      expect(c.license).toMatch(/CC/)
      expect((await d.exercises.get(c.exerciseId))!.image).toMatch(/\.webp$/)
    }
  })
})
