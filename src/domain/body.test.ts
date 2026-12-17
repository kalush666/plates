import { describe, expect, it } from 'vitest'
import { bodySeries, cleanEntry, latestWeight, recentChange, sortEntries } from './body'
import { cmToDisplay, displayToCm, lengthUnit } from './units'

const e = (date: string, weightKg?: number, waistCm?: number) => ({ date, ...(weightKg !== undefined ? { weightKg } : {}), ...(waistCm !== undefined ? { waistCm } : {}) })

describe('body log', () => {
  it('cleans out-of-range and missing values', () => {
    expect(cleanEntry({ date: '2026-01-01', weightKg: 80.123, waistCm: 5 })).toEqual({ date: '2026-01-01', weightKg: 80.12 })
    expect(cleanEntry({ date: '2026-01-01', weightKg: 1000 })).toBeUndefined()
    expect(cleanEntry({ date: '2026-01-01' })).toBeUndefined()
    expect(cleanEntry({ date: '2026-01-01', weightKg: NaN })).toBeUndefined()
  })
  it('latest weight skips entries with only measurements', () => {
    expect(latestWeight([e('2026-01-01', 80), e('2026-01-05', undefined, 90), e('2026-01-03', 81)])).toEqual({ date: '2026-01-03', weightKg: 81 })
    expect(latestWeight([e('2026-01-05', undefined, 90)])).toBeUndefined()
    expect(latestWeight([])).toBeUndefined()
  })
  it('sorts newest first and builds an oldest-first series', () => {
    const list = [e('2026-01-03', 81), e('2026-01-01', 80), e('2026-01-02', undefined, 90)]
    expect(sortEntries(list).map((x) => x.date)).toEqual(['2026-01-03', '2026-01-02', '2026-01-01'])
    expect(bodySeries(list, 'weightKg').map((p) => p.v)).toEqual([80, 81])
    expect(bodySeries(list, 'waistCm')).toHaveLength(1)
  })
  it('change over a window', () => {
    const list = [e('2026-01-01', 82), e('2026-01-20', 80), e('2026-02-01', 79)]
    expect(recentChange(list, 'weightKg', 30)).toEqual({ latest: 79, change: -1 }) // base = 01-20 is not earliest, window starts 01-02
    expect(recentChange(list, 'weightKg', 60)).toEqual({ latest: 79, change: -3 })
    expect(recentChange([e('2026-01-01', 80)], 'weightKg', 30)).toBeUndefined()
    expect(recentChange([e('2026-01-01', 80), e('2026-03-01', 79)], 'weightKg', 7)).toBeUndefined()
  })
  it('converts measurements for lb users', () => {
    expect(lengthUnit('kg')).toBe('cm')
    expect(lengthUnit('lb')).toBe('in')
    expect(cmToDisplay(100, 'lb')).toBe(39.4)
    expect(displayToCm(39.4, 'lb')).toBeCloseTo(100.1, 0)
    expect(displayToCm(90, 'kg')).toBe(90)
  })
})
