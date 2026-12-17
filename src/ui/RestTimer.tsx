import { useEffect, useRef, useState } from 'react'
import { REST_ADJUST_SEC, formatClock, restRemainingSec } from '../domain/logger'
import { beep } from './beep'

const FLASH_MS = 800

/** Rest countdown derived from an end timestamp, so it is correct after reloads and backgrounding. */
export function RestTimer({ endsAt, onAdjust, onSkip }: {
  endsAt: number; onAdjust: (deltaSec: number) => void; onSkip: () => void
}) {
  const [now, setNow] = useState(() => Date.now())
  const [flash, setFlash] = useState(false)
  const alerted = useRef<number | null>(null)
  const wasLive = useRef(false)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [])

  const left = restRemainingSec(endsAt, now)

  // Adding time after zero re-arms the alert.
  useEffect(() => { if (left > 0) wasLive.current = true }, [left])

  useEffect(() => {
    if (left > 0 || !wasLive.current || alerted.current === endsAt) return
    alerted.current = endsAt
    wasLive.current = false
    beep()
    setFlash(true)
    const id = window.setTimeout(() => setFlash(false), FLASH_MS)
    return () => clearTimeout(id)
  }, [left, endsAt])

  return (
    <div className={`rest${flash ? ' flash' : ''}`} role="timer" aria-label="Rest timer">
      <button className="rest-adj" aria-label={`Subtract ${REST_ADJUST_SEC} seconds`} onClick={() => onAdjust(-REST_ADJUST_SEC)}>−{REST_ADJUST_SEC}</button>
      <div className="rest-time">
        <span className="num">{formatClock(left)}</span>
        <small>{left === 0 ? 'Rest over' : 'Rest'}</small>
      </div>
      <button className="rest-adj" aria-label={`Add ${REST_ADJUST_SEC} seconds`} onClick={() => onAdjust(REST_ADJUST_SEC)}>+{REST_ADJUST_SEC}</button>
      <button className="rest-skip" aria-label={left === 0 ? 'Dismiss' : 'Skip'} onClick={onSkip}>{left === 0 ? 'Dismiss' : 'Skip'}</button>
    </div>
  )
}
