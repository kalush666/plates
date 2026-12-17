import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { calendarData } from '../db/schedule'
import { monthGrid } from '../domain/calendar'
import { dayKey } from '../domain/streak'
import { Glyph } from './icons'

const DOW = [['S', 'Sunday'], ['M', 'Monday'], ['T', 'Tuesday'], ['W', 'Wednesday'], ['T', 'Thursday'], ['F', 'Friday'], ['S', 'Saturday']]
const STATE_TEXT = { workout: 'workout', rest: 'rest day', none: 'nothing logged', future: 'upcoming' }

/** Month calendar of the day streak: workout days filled, rest days dashed, today outlined. Read-only. */
export function StreakCalendar({ current, longest }: { current: number; longest: number }) {
  const [today] = useState(() => dayKey(Date.now()))
  const [ym, setYm] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const first = dayKey(new Date(ym.y, ym.m, 1, 12).getTime())
  const last = dayKey(new Date(ym.y, ym.m + 1, 0, 12).getTime())
  const data = useLiveQuery(() => calendarData(first, last), [first, last])
  const isNow = today.slice(0, 7) === first.slice(0, 7)
  const step = (n: number) => setYm((c) => { const d = new Date(c.y, c.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  const title = new Date(ym.y, ym.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const weeks = monthGrid(ym.y, ym.m, data?.workoutDays ?? new Set(), data?.restDays ?? new Set(), today)
  const cells = weeks.flat().filter((c) => c !== null)
  const trained = cells.filter((c) => c.state === 'workout').length
  const rested = cells.filter((c) => c.state === 'rest').length
  return (
    <>
      <p className="cal-streak"><span className="num">{current}</span> {current === 1 ? 'day' : 'days'} <span className="muted">· best {longest}</span></p>
      <div className="week-nav">
        <button className="pill" onClick={() => step(-1)}><Glyph name="back" size={18} />Earlier month</button>
        <button className="pill" disabled={isNow} onClick={() => step(1)}>Later month<Glyph name="chevron" size={18} /></button>
      </div>
      <table className="cal">
        <caption>{title}</caption>
        <thead><tr>{DOW.map(([s, full], i) => <th key={i} scope="col" abbr={full}><span aria-hidden="true">{s}</span><span className="sr-only">{full}</span></th>)}</tr></thead>
        <tbody>
          {weeks.map((w, i) => (
            <tr key={i}>
              {w.map((c, j) => (
                <td key={j}>{c && (
                  <span className={`cal-day ${c.state}${c.today ? ' today' : ''}`}>
                    <span aria-hidden="true">{c.day}</span>
                    <span className="sr-only">{c.day}{c.today ? ', today' : ''}, {STATE_TEXT[c.state]}</span>
                  </span>
                )}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="heat-legend" aria-hidden="true">
        <li><span className="cal-swatch workout" />Workout</li><li><span className="cal-swatch rest" />Rest day</li><li><span className="cal-swatch today" />Today</li>
      </ul>
      <p className="muted">{trained} {trained === 1 ? 'workout day' : 'workout days'} and {rested} rest {rested === 1 ? 'day' : 'days'} in {title}.</p>
    </>
  )
}
