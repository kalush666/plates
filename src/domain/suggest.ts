import { e1rm } from './pr'
import type { ExerciseKind } from './types'
import { fromDisplay, toDisplay, type Unit } from './units'

export interface SessionSet { weightKg: number; reps: number }

/** What to offer as a tappable hint. Never applied without a tap. */
export type Suggestion =
  | { kind: 'progress'; weightKg: number; reason: string }
  | { kind: 'reps'; weightKg: number; reps: number; reason: string }
  | { kind: 'deload'; weightKg: number; reason: string }

export const DEFAULT_TOP_REPS = 10
/** Sessions with no new best before a deload is suggested. */
export const STALL_SESSIONS = 3
export const DELOAD_FACTOR = 0.9

const roundTo = (v: number, step: number) => Math.round(v / step) * step
const clean = (v: number) => Math.round(v * 100) / 100

/**
 * Double progression, deterministic and explainable. `sessions` are the exercise's earlier workouts, most recent first,
 * each with its working sets (no warm-ups). Weighted exercises only.
 * - Every set at last session's top weight reached `topReps`: try top weight + `incrementKg`.
 * - Else, if the last 3 sessions all failed to beat the best e1RM of the sessions before them (needs 4 sessions):
 *   deload to 90% of the top weight (rounded to the increment).
 * - Else: same weight, one more rep than the weakest set at that weight.
 */
export function suggestNext(sessions: SessionSet[][], opts: { kind: ExerciseKind; incrementKg: number; topReps?: number }): Suggestion | undefined {
  if (opts.kind !== 'weighted') return undefined
  const topReps = opts.topReps ?? DEFAULT_TOP_REPS
  const last = sessions[0]?.filter((s) => s.weightKg > 0 && s.reps > 0)
  if (!last?.length) return undefined
  const top = Math.max(...last.map((s) => s.weightKg))
  const atTop = last.filter((s) => s.weightKg === top)
  const weakest = Math.min(...atTop.map((s) => s.reps))

  if (weakest >= topReps) {
    return { kind: 'progress', weightKg: clean(top + opts.incrementKg), reason: `Every set hit ${topReps} reps last time` }
  }
  if (sessions.length > STALL_SESSIONS) {
    const best = (ss: SessionSet[]) => Math.max(0, ...ss.map((s) => e1rm(s.weightKg, s.reps)))
    const before = Math.max(...sessions.slice(STALL_SESSIONS).map(best))
    if (sessions.slice(0, STALL_SESSIONS).every((s) => best(s) <= before)) {
      return { kind: 'deload', weightKg: clean(Math.max(opts.incrementKg, roundTo(top * DELOAD_FACTOR, opts.incrementKg))), reason: `No new best in ${STALL_SESSIONS} sessions. A lighter week can help` }
    }
  }
  return { kind: 'reps', weightKg: top, reps: weakest + 1, reason: `Your weakest set at this weight was ${weakest} reps` }
}

/** One plate step: 2.5 kg, or 5 lb (as kg). */
export const incrementFor = (unit: Unit) => (unit === 'kg' ? 2.5 : fromDisplay(5, 'lb'))

/** Text for the hint chip, in the display unit. */
export function suggestionText(s: Suggestion, unit: Unit): string {
  const w = `${toDisplay(s.weightKg, unit)} ${unit}`
  return s.kind === 'progress' ? `Try ${w}` : s.kind === 'deload' ? `Deload to ${w}` : `Aim for ${s.reps} reps at ${w}`
}
