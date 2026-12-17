import { useLiveQuery } from 'dexie-react-hooks'
import { dayKey } from '../domain/streak'
import { toDisplay } from '../domain/units'
import { db, getSettings } from '../db/schema'
import { recentWorkouts } from '../db/repo'

/** The last few workouts as compact rows; tapping one opens its day on Home. */
export function RecentWorkouts({ onSelect }: { onSelect: (day: string) => void }) {
  const data = useLiveQuery(async () => {
    const [workouts, settings] = await Promise.all([recentWorkouts(4), getSettings()])
    const rows = await Promise.all(workouts.map(async (w) => {
      const sets = (await db.sets.where('workoutId').equals(w.id).toArray()).filter((s) => !s.isWarmup)
      return { w, count: sets.length, vol: sets.reduce((a, s) => a + s.weightKg * s.reps, 0) }
    }))
    return { rows, unit: settings.unit }
  }, [])
  if (!data || data.rows.length === 0) return null
  return (
    <section aria-label="Recent workouts">
      <h2 className="section">Recent</h2>
      <ul className="list">
        {data.rows.map(({ w, count, vol }) => (
          <li key={w.id}>
            <button className="row" onClick={() => onSelect(dayKey(w.startedAt))}>
              <span><strong>{w.name}</strong><br /><small className="muted">{new Date(w.startedAt).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</small></span>
              <span className="muted">{count} {count === 1 ? 'set' : 'sets'} · {Math.round(toDisplay(vol, data.unit))} {data.unit}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
