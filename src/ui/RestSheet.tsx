import { setExerciseRest } from '../db/exercises'
import { formatClock } from '../domain/logger'
import { REST_CHOICES } from '../domain/rest'
import { Sheet } from './Sheet'

/** Pick how long to rest after sets of one exercise, or fall back to the Settings default. */
export function RestSheet({ exerciseId, name, restSec, defaultSec, onClose }: {
  exerciseId: string; name: string; restSec?: number; defaultSec: number; onClose: () => void
}) {
  const own = restSec !== undefined && restSec > 0
  const choices = [...new Set([...REST_CHOICES, ...(own ? [restSec] : [])])].sort((a, b) => a - b)
  return (
    <Sheet label="Rest time" onClose={onClose} footer={<button className="pill primary grow" onClick={onClose}>Done</button>}>
      <p className="muted sheet-sub">After a set of {name}</p>
      <div className="chips wrap" role="group" aria-label="Rest time">
        <button className="chip" aria-pressed={!own} onClick={() => void setExerciseRest(exerciseId, undefined)}>Default {formatClock(defaultSec)}</button>
        {choices.map((s) => (
          <button key={s} className="chip" aria-pressed={own && restSec === s} onClick={() => void setExerciseRest(exerciseId, s)}>{formatClock(s)}</button>
        ))}
      </div>
    </Sheet>
  )
}
