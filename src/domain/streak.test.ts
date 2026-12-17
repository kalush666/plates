import { describe, expect, it } from 'vitest'
import { monthGrid } from './calendar'
import { computeStreak, isBestStreak, streakAtRisk } from './streak'

const at = (d: number, h = 10) => new Date(2026, 11, d, h).getTime()

describe('streakAtRisk', () => {
  const yesterdayRun = computeStreak([at(14), at(15), at(16)], [], 3, at(17, 19)) // Dec 14-16 done, today Dec 17 not
  it('needs a streak to lose, an uncounted today and the evening', () => {
    expect(yesterdayRun).toMatchObject({ current: 3, todayCounted: false })
    expect(streakAtRisk(yesterdayRun, at(17, 19))).toBe(true)
    expect(streakAtRisk(yesterdayRun, at(17, 18))).toBe(true)
    expect(streakAtRisk(yesterdayRun, at(17, 17))).toBe(false) // before 6 pm
  })
  it('is off once today counts (workout or rest day) or when there is no streak', () => {
    expect(streakAtRisk(computeStreak([at(15), at(16), at(17, 9)], [], 3, at(17, 19)), at(17, 19))).toBe(false)
    expect(streakAtRisk(computeStreak([at(15), at(16)], ['2026-12-17'], 3, at(17, 19)), at(17, 19))).toBe(false)
    expect(streakAtRisk(computeStreak([at(10)], [], 3, at(17, 19)), at(17, 19))).toBe(false) // broke last week: current 0
    expect(streakAtRisk(computeStreak([], [], 3, at(17, 19)), at(17, 19))).toBe(false)
  })
  it('does not change the streak rules: today never breaks it, and rest days count', () => {
    expect(computeStreak([at(16)], ['2026-12-15'], 3, at(17, 23)).current).toBe(2)
  })
})

describe('isBestStreak', () => {
  it('the running streak equals the longest and is at least 2 days', () => {
    expect(isBestStreak({ current: 5, longest: 5 })).toBe(true)
    expect(isBestStreak({ current: 4, longest: 9 })).toBe(false)
    expect(isBestStreak({ current: 1, longest: 1 })).toBe(false)
  })
})

describe('monthGrid', () => {
  const g = monthGrid(2026, 11, new Set(['2026-12-01', '2026-12-16']), new Set(['2026-12-15']), '2026-12-17')
  it('Sunday-first weeks padded with nulls; Dec 1 2026 is a Tuesday', () => {
    expect(g.every((w) => w.length === 7)).toBe(true)
    expect(g[0].map((c) => c?.day ?? null)).toEqual([null, null, 1, 2, 3, 4, 5])
    expect(g.flat().filter(Boolean)).toHaveLength(31)
  })
  it('marks workout, rest, none, future and today', () => {
    const by = new Map(g.flat().flatMap((c) => (c ? [[c.date, c] as const] : [])))
    expect(by.get('2026-12-01')?.state).toBe('workout')
    expect(by.get('2026-12-15')?.state).toBe('rest')
    expect(by.get('2026-12-10')?.state).toBe('none')
    expect(by.get('2026-12-18')?.state).toBe('future')
    expect(by.get('2026-12-17')).toMatchObject({ today: true, state: 'none' })
  })
  it('a six-row month (Aug 2026 starts Saturday) and February', () => {
    expect(monthGrid(2026, 7, new Set(), new Set(), '2026-12-17')).toHaveLength(6)
    expect(monthGrid(2027, 1, new Set(), new Set(), '2026-12-17').flat().filter(Boolean)).toHaveLength(28)
  })
})
