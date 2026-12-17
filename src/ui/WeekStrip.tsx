import { useLiveQuery } from 'dexie-react-hooks'
import { useLayoutEffect, useRef, useState } from 'react'
import { dayState, plannedFor, weekKeys, weekdayOf, type DayState } from '../domain/calendar'
import { addDays, dayKey, weekStart } from '../domain/streak'
import { calendarData } from '../db/schedule'

const BEFORE = 26 // weeks of history you can scroll back
const AFTER = 8 // weeks ahead
const LETTERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MARK: Record<DayState, string> = { done: '✓', rest: 'z', planned: '○', missed: '·', empty: '' }
const WORD: Record<DayState, string> = { done: 'workout done', rest: 'rest day', planned: 'workout planned', missed: 'missed', empty: '' }

/** Sun to Sat strip, one week per page. Scroll sideways for other weeks; the selected day follows the page. */
export function WeekStrip({ today, selected, onSelect }: { today: string; selected: string; onSelect: (key: string) => void }) {
  const thisWeek = dayKey(weekStart(new Date(today.replace(/-/g, '/')).getTime()))
  const weeks = Array.from({ length: BEFORE + 1 + AFTER }, (_, i) => addDays(thisWeek, (i - BEFORE) * 7))
  const ref = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(BEFORE)
  const data = useLiveQuery(() => calendarData(weeks[0], addDays(weeks.at(-1)!, 6)), [today])

  useLayoutEffect(() => { const el = ref.current; if (el) el.scrollLeft = BEFORE * el.clientWidth }, [])

  const goTo = (i: number, smooth: boolean) => {
    const el = ref.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
  }
  const onScroll = () => {
    const el = ref.current
    if (!el || !el.clientWidth) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    if (i === page) return
    setPage(i)
    // Keep the selection inside the visible week: today if visible, else the same weekday.
    const keys = weekKeys(weeks[i])
    onSelect(keys.includes(today) ? today : keys[weekdayOf(selected)])
  }

  const label = new Date(weeks[page].replace(/-/g, '/') + ' 12:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  return (
    <section aria-label="Week">
      <div className="week-head">
        <h2 className="section first">{label}</h2>
        {page !== BEFORE && <button className="link" onClick={() => { goTo(BEFORE, true); onSelect(today) }}>Today</button>}
      </div>
      <div className="weeks" ref={ref} onScroll={onScroll}>
        {weeks.map((w, wi) => (
          // Only the visible week takes keyboard focus and screen reader attention; the other 34 pages are inert.
          <div className="week" key={w} inert={wi !== page}>
            {weekKeys(w).map((k) => {
              const state = data
                ? dayState({ date: k, today, hasWorkout: data.workoutDays.has(k), isRest: data.restDays.has(k), planned: plannedFor(k, data.plans, data.schedule) })
                : 'empty'
              const dow = LETTERS[weekdayOf(k)]
              return (
                <button
                  key={k} className={`day ${state}${k === selected ? ' sel' : ''}${k === today ? ' today' : ''}`}
                  aria-pressed={k === selected}
                  aria-label={`${dow} ${Number(k.slice(8))}${k === today ? ', today' : ''}${WORD[state] ? `, ${WORD[state]}` : ''}`}
                  onClick={() => onSelect(k)}
                >
                  <span className="dow">{dow}</span>{' '}
                  <span className="num">{Number(k.slice(8))}</span>
                  <span className="mark" aria-hidden="true">{MARK[state]}</span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
