import { useState } from 'react'
import { addDays, dayKey, weekStart } from '../domain/streak'
import { Glyph } from './icons'
import { WeekRecap } from './WeekRecap'

/** Weekly recap sub-screen of You: this week so far, with buttons to step back through earlier weeks. */
export function RecapScreen() {
  const [thisWeek] = useState(() => dayKey(weekStart(Date.now())))
  const [start, setStart] = useState(thisWeek)
  const isNow = start === thisWeek
  return (
    <>
      <div className="week-nav">
        <button className="pill" onClick={() => setStart(addDays(start, -7))}><Glyph name="back" size={18} />Earlier week</button>
        <button className="pill" disabled={isNow} onClick={() => setStart(addDays(start, 7))}>Later week<Glyph name="chevron" size={18} /></button>
      </div>
      <p className="muted s">{isNow ? 'This week so far' : start === addDays(thisWeek, -7) ? 'Last week' : 'Earlier'}</p>
      <WeekRecap start={start} />
    </>
  )
}
