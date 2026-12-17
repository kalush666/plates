const LB_PER_KG = 2.20462

export const toDisplay = (kg: number, unit: 'kg' | 'lb') =>
  Math.round((unit === 'kg' ? kg : kg * LB_PER_KG) * 10) / 10
export const fromDisplay = (v: number, unit: 'kg' | 'lb') => (unit === 'kg' ? v : v / LB_PER_KG)
