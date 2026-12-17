import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { loadExerciseHistory } from './history'
import { PlatesDB, saveSettings } from './schema'

describe('loadExerciseHistory', () => {
  it('reads one exercise across workouts, newest first, with series and unit', async () => {
    const d = new PlatesDB('test-history')
    await saveSettings({ unit: 'lb' }, d)
    await d.exercises.put({ id: 'bench', name: 'Bench', muscleGroups: ['chest'], equipment: 'barbell', kind: 'weighted', isCustom: false, aliases: [] })
    await d.workouts.bulkPut([
      { id: 'a', startedAt: 100, endedAt: 200, name: 'A', notes: '', source: 'app' },
      { id: 'b', startedAt: 300, endedAt: 400, name: 'B', notes: '', source: 'app' },
    ])
    const set = (id: string, workoutId: string, weightKg: number, exerciseId = 'bench') => ({ id, workoutId, exerciseId, order: 0, weightKg, reps: 5, isWarmup: false, completedAt: 1 })
    await d.sets.bulkPut([set('1', 'a', 60), set('2', 'b', 70), set('3', 'b', 500, 'squat')])
    const h = await loadExerciseHistory('bench', d)
    expect(h.unit).toBe('lb')
    expect(h.sessions.map((s) => s.name)).toEqual(['B', 'A'])
    expect(h.records.heaviest?.weightKg).toBe(70)
    expect(h.e1rmSeries).toHaveLength(2)
    expect((await loadExerciseHistory('nothing', d)).sessions).toEqual([])
  })
})
