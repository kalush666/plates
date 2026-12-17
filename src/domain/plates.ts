import type { Unit } from './units'

/** Bar weight and the plate sizes the gym has (a pair of each, any number of pairs), all in the display unit. */
export interface PlateKit { bar: number; plates: number[] }

export const DEFAULT_KITS: Record<Unit, PlateKit> = {
  kg: { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
}
/** Every size offered in Settings. */
export const PLATE_CHOICES: Record<Unit, number[]> = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5],
  lb: [55, 45, 35, 25, 10, 5, 2.5, 1.25],
}

export interface PlateResult {
  /** Plates for ONE side, heaviest first. */
  perSide: number[]
  /** What the bar really weighs with those plates on both sides. */
  loaded: number
  /** Target minus loaded (>= 0): weight that the plates cannot make. */
  short: number
  /** The target is lighter than the empty bar. */
  belowBar: boolean
}

const MAX_TARGET = 2000
const cents = (v: number) => Math.round(v * 100)

/**
 * Plates per side for `target` (total weight including the bar). Uses the fewest plates that reach the
 * heaviest loadable weight not above the target, so 40 with only 25s and 20s still gives 20 + 20.
 */
export function platesPerSide(target: number, bar: number, available: number[]): PlateResult {
  const t = Math.min(cents(target), MAX_TARGET * 100), b = cents(bar)
  if (!(t >= b)) return { perSide: [], loaded: bar, short: 0, belowBar: t < b }
  const sizes = [...new Set(available.map(cents).filter((p) => p > 0))].sort((x, y) => y - x)
  const goal = Math.floor((t - b) / 2)
  // fewest[x] = fewest plates summing to exactly x (hundredths), -1 = unreachable.
  const fewest = new Int32Array(goal + 1).fill(-1)
  const last = new Int32Array(goal + 1)
  fewest[0] = 0
  for (let x = 1; x <= goal; x++) {
    for (const p of sizes) {
      if (p <= x && fewest[x - p] >= 0 && (fewest[x] < 0 || fewest[x - p] + 1 < fewest[x])) { fewest[x] = fewest[x - p] + 1; last[x] = p }
    }
  }
  let best = goal
  while (best > 0 && fewest[best] < 0) best--
  const perSide: number[] = []
  for (let x = best; x > 0; x -= last[x]) perSide.push(last[x] / 100)
  perSide.sort((p, q) => q - p)
  const loaded = (b + 2 * best) / 100
  return { perSide, loaded, short: Math.round((t - b - 2 * best)) / 100, belowBar: false }
}

/** Kit for the unit: the saved one, else the default. */
export function kitFor(saved: Partial<Record<Unit, PlateKit>> | undefined, unit: Unit): PlateKit {
  return saved?.[unit] ?? DEFAULT_KITS[unit]
}

/** Adds the plate size if missing, removes it if present. Keeps the list sorted heaviest first. */
export function togglePlate(kit: PlateKit, plate: number): PlateKit {
  const plates = kit.plates.includes(plate) ? kit.plates.filter((p) => p !== plate) : [...kit.plates, plate]
  return { ...kit, plates: plates.sort((a, b) => b - a) }
}

/** "2 × 25, 1 × 5" style summary for a side. */
export function summarizePlates(perSide: number[]): string {
  const counts = new Map<number, number>()
  for (const p of perSide) counts.set(p, (counts.get(p) ?? 0) + 1)
  return [...counts].map(([p, n]) => `${n} × ${p}`).join(', ')
}
