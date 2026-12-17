import { describe, expect, it } from 'vitest'
import { fmtWeight, toDisplay, toKg } from './units'

describe('units', () => {
  it('shows kg unchanged and lb rounded to 0.1', () => {
    expect(toDisplay(62.5, 'kg')).toBe(62.5)
    expect(toDisplay(61.235, 'lb')).toBe(135)
    expect(fmtWeight(100, 'lb')).toBe('220.5 lb')
    expect(fmtWeight(60, 'kg')).toBe('60 kg')
  })
  it('stores a typed lb weight as kg that shows the same number again', () => {
    for (const lb of [45, 135, 225, 312.5, 2.5]) expect(toDisplay(toKg(lb, 'lb'), 'lb')).toBe(lb)
    expect(toKg(80, 'kg')).toBe(80)
  })
})
