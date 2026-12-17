import type { PrDetail } from './pr'
import { toDisplay, type Unit } from './units'

/** One line for a broken record, weights in the display unit: "Est. 1RM 80 to 85 kg". */
export function describePr(d: PrDetail, unit: Unit): string {
  const w = (kg: number) => toDisplay(kg, unit)
  switch (d.kind) {
    case 'e1rm': return `Est. 1RM ${w(d.before)} → ${w(d.after)} ${unit}`
    case 'heaviest': return `Heaviest ${w(d.before)} → ${w(d.after)} ${unit}`
    case 'workoutVolume': return `Workout volume ${Math.round(w(d.before))} → ${Math.round(w(d.after))} ${unit}`
    case 'repsAtWeight': {
      const at = d.weightKg ? ` at ${w(d.weightKg)} ${unit}` : ''
      return d.before > 0 ? `Reps${at} ${d.before} → ${d.after}` : `New best${at}: ${d.after} reps`
    }
  }
}

/** The records worth a line: reps-at-a-weight is dropped when a bigger record (1RM, heaviest, volume) was set by the same set. */
export function headlinePrs(details: PrDetail[]): PrDetail[] {
  return details.length > 1 ? details.filter((d) => d.kind !== 'repsAtWeight') : details
}
