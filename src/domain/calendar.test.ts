import { describe, expect, it } from 'vitest'
import { dayRange, dayState, plannedFor, weekdayOf, weekKeys } from './calendar'

describe('calendar', () => {
  it('a week is Sunday to Saturday', () => {
    const k = weekKeys('2025-01-05')
    expect(k[0]).toBe('2025-01-05')
    expect(k[6]).toBe('2025-01-11')
    expect(weekdayOf(k[0])).toBe(0)
    expect(weekdayOf(k[6])).toBe(6)
  })
  it('weeks cross month and year ends', () => {
    expect(weekKeys('2024-12-29')[6]).toBe('2025-01-04')
  })
  it('one-off plan beats the schedule, null clears it', () => {
    const schedule = [null, 'push', null, null, null, null, null] // Monday = push
    expect(plannedFor('2025-01-06', new Map(), schedule)).toBe('push')
    expect(plannedFor('2025-01-06', new Map([['2025-01-06', 'legs']]), schedule)).toBe('legs')
    expect(plannedFor('2025-01-06', new Map([['2025-01-06', null]]), schedule)).toBeNull()
    expect(plannedFor('2025-01-07', new Map(), schedule)).toBeNull()
    expect(plannedFor('2025-01-06', new Map(), undefined)).toBeNull()
  })
  it('day states', () => {
    const base = { today: '2025-01-08', hasWorkout: false, isRest: false, planned: null }
    expect(dayState({ ...base, date: '2025-01-07', hasWorkout: true, isRest: true })).toBe('done')
    expect(dayState({ ...base, date: '2025-01-07', isRest: true })).toBe('rest')
    expect(dayState({ ...base, date: '2025-01-08', planned: 'x' })).toBe('planned')
    expect(dayState({ ...base, date: '2025-01-07', planned: 'x' })).toBe('missed')
    expect(dayState({ ...base, date: '2025-01-07' })).toBe('empty')
  })
  it('day range spans one local day', () => {
    const [a, b] = dayRange('2025-03-09')
    expect(new Date(a).getDate()).toBe(9)
    expect(new Date(b).getDate()).toBe(10)
  })
})
