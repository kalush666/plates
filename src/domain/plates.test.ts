import { describe, expect, it } from 'vitest'
import { DEFAULT_KITS, kitFor, platesPerSide, summarizePlates, togglePlate } from './plates'

const kg = DEFAULT_KITS.kg.plates
describe('platesPerSide', () => {
  it('empty bar needs no plates', () => {
    expect(platesPerSide(20, 20, kg)).toMatchObject({ perSide: [], loaded: 20, short: 0, belowBar: false })
  })
  it('82.5 on a 20 kg bar: 25 + 5 + 1.25 per side', () => {
    const r = platesPerSide(82.5, 20, kg)
    expect(r.perSide).toEqual([25, 5, 1.25])
    expect(r.loaded).toBe(82.5)
    expect(r.short).toBe(0)
  })
  it('100 kg: 25 + 15 per side (fewest plates)', () => {
    expect(platesPerSide(100, 20, kg).perSide).toEqual([25, 15])
  })
  it('finds exact sums greedy would miss', () => {
    expect(platesPerSide(80, 0, [25, 20]).perSide).toEqual([20, 20])
  })
  it('reports what the plates cannot make', () => {
    const r = platesPerSide(61, 20, kg) // 20.5 per side, smallest plate 1.25
    expect(r.loaded).toBe(60)
    expect(r.short).toBe(1)
  })
  it('lighter than the bar', () => {
    expect(platesPerSide(15, 20, kg)).toMatchObject({ belowBar: true, perSide: [] })
  })
  it('lb kit: 225 on a 45 bar is two 45s per side', () => {
    expect(platesPerSide(225, 45, DEFAULT_KITS.lb.plates).perSide).toEqual([45, 45])
  })
  it('no plates at all, decimals and junk input', () => {
    expect(platesPerSide(100, 20, []).short).toBe(80)
    expect(platesPerSide(57.5, 15, [10, 1.25, 0]).perSide).toEqual([10, 10, 1.25])
    expect(platesPerSide(NaN, 20, kg).belowBar).toBe(false)
  })
})

describe('plate kit helpers', () => {
  it('kitFor falls back to the default per unit', () => {
    expect(kitFor(undefined, 'lb')).toEqual(DEFAULT_KITS.lb)
    expect(kitFor({ kg: { bar: 15, plates: [10] } }, 'kg').bar).toBe(15)
    expect(kitFor({ kg: { bar: 15, plates: [10] } }, 'lb').bar).toBe(45)
  })
  it('togglePlate adds sorted and removes', () => {
    const k = { bar: 20, plates: [20, 5] }
    expect(togglePlate(k, 10).plates).toEqual([20, 10, 5])
    expect(togglePlate(k, 5).plates).toEqual([20])
  })
  it('summarizes', () => { expect(summarizePlates([25, 25, 5])).toBe('2 × 25, 1 × 5') })
})
