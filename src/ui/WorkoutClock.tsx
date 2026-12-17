import { useEffect, useState } from 'react'
import { formatElapsed } from '../domain/logger'

/** Elapsed time since the workout started, from the stored start timestamp (correct after reloads). */
export function WorkoutClock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])
  return <span className="clock num" role="timer" aria-label="Workout time">{formatElapsed(now - startedAt)}</span>
}
