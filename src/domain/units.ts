const LB_PER_KG = 2.20462

export type Unit = 'kg' | 'lb'

export const toDisplay = (kg: number, unit: Unit) =>
  Math.round((unit === 'kg' ? kg : kg * LB_PER_KG) * 10) / 10
export const fromDisplay = (v: number, unit: Unit) => (unit === 'kg' ? v : v / LB_PER_KG)

/** A typed weight in `unit` as kg for storage (lb values keep 3 decimals so 135 lb shows as 135 again). */
export const toKg = (v: number, unit: Unit) => (unit === 'kg' ? v : Math.round(fromDisplay(v, unit) * 1000) / 1000)

/** "62.5 kg" / "135 lb" from stored kg. */
export const fmtWeight = (kg: number, unit: Unit) => `${toDisplay(kg, unit)} ${unit}`
