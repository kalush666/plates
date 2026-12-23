import { useEffect, useRef, useState } from 'react'
import { formatClock, type DraftWorkout } from '../domain/logger'
import { Glyph } from './icons'
import { WorkoutClock } from './WorkoutClock'

/** Rest time left in whole seconds from the stored end timestamp, or null when no rest is running. */
function RestLeft({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [])
  const left = Math.ceil((endsAt - now) / 1000)
  return <span className="muted num">{left > 0 ? `Rest ${formatClock(left)}` : 'Rest over'}</span>
}

/** The minimized workout: a slim bar above the tabs. Tap it or swipe up to reopen the workout. */
export function SessionBar({ draft, onOpen }: { draft: DraftWorkout; onOpen: () => void }) {
  const startY = useRef<number | null>(null)
  return (
    <button
      className="session-bar" aria-label={`Workout in progress: ${draft.workout.name}. Open`}
      onClick={onOpen}
      onTouchStart={(e) => { startY.current = e.touches[0]?.clientY ?? null }}
      onTouchEnd={(e) => {
        const y = e.changedTouches[0]?.clientY
        if (startY.current !== null && y !== undefined && startY.current - y > 40) { e.preventDefault(); onOpen() }
        startY.current = null
      }}
    >
      <span className="session-grip" aria-hidden="true" />
      <span className="stack"><span className="session-name">{draft.workout.name}</span>{draft.restEndsAt !== undefined && <RestLeft endsAt={draft.restEndsAt} />}</span>
      <WorkoutClock startedAt={draft.workout.startedAt} />
      <Glyph name="up" />
    </button>
  )
}
