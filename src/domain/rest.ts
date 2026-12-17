import type { Exercise } from './types'

/** Rest durations offered in Settings and the exercise rest sheet (seconds). */
export const REST_CHOICES = [30, 45, 60, 90, 120, 150, 180, 240, 300]
export const REST_MAX_SEC = 900

/** Rest after a set: the exercise's own time when it has a sane one, else the default from Settings. */
export function restSecFor(exercise: Pick<Exercise, 'restSec'> | undefined, defaultSec: number): number {
  const own = exercise?.restSec
  return own !== undefined && Number.isFinite(own) && own > 0 && own <= REST_MAX_SEC ? Math.round(own) : defaultSec
}
