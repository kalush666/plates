import { useLiveQuery } from 'dexie-react-hooks'
import { getSettings } from '../db/schema'
import { listRoutines } from '../db/routines'
import { setScheduleDay } from '../db/schedule'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Weekday to routine. Home reads this; a choice on a single date overrides it. */
export function ScheduleEditor() {
  const routines = useLiveQuery(listRoutines, [], [])
  const settings = useLiveQuery(() => getSettings())
  if (!settings) return null
  return (
    <section aria-label="Weekly schedule">
      <h2 className="section">Weekly schedule</h2>
      {DAYS.map((name, i) => (
        <label key={name} className="row sched">
          <span>{name}</span>
          <select
            className="search select" aria-label={name} value={settings.schedule?.[i] ?? ''}
            onChange={(e) => void setScheduleDay(i, e.target.value || null)}
          >
            <option value="">Rest or none</option>
            {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
      ))}
    </section>
  )
}
