import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { dayRange, weekKeys } from '../domain/calendar'
import { musclesOfSets } from '../domain/muscles'
import { addDays, dayKey, weekStart } from '../domain/streak'
import { db } from '../db/schema'
import { BodyFigure } from './BodyFigure'

/** The last two weeks, each trained day showing the muscles it worked. */
export function Memories() {
  const [now] = useState(() => Date.now())
  const today = dayKey(now)
  const thisWeek = dayKey(weekStart(now))
  const keys = [...weekKeys(addDays(thisWeek, -7)), ...weekKeys(thisWeek)]
  const data = useLiveQuery(async () => {
    const [from] = dayRange(keys[0]); const [, to] = dayRange(keys[13])
    const [workouts, ex] = await Promise.all([db.workouts.where('startedAt').between(from, to, true, false).toArray(), db.exercises.toArray()])
    const byDay = new Map<string, string[]>()
    for (const w of workouts) {
      const sets = await db.sets.where('workoutId').equals(w.id).toArray()
      const k = dayKey(w.startedAt)
      byDay.set(k, [...new Set([...(byDay.get(k) ?? []), ...musclesOfSets(sets, ex)])])
    }
    return byDay
  }, [today])
  return (
    <section aria-label="Last two weeks">
      <h2 className="section">Last two weeks</h2>
      <div className="memories">
        {keys.map((k) => {
          const m = data?.get(k)
          return (
            <div key={k} className={`mem${k === today ? ' today' : ''}${m ? '' : ' empty'}`} role="img" aria-label={`${new Date(k.replace(/-/g, '/')).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}${m ? ', trained' : ''}`}>
              <span className="num">{Number(k.slice(8))}</span>
              {m && <BodyFigure muscles={m} compact />}
            </div>
          )
        })}
      </div>
    </section>
  )
}
