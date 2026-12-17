import { useMemo, useState } from 'react'
import { HEAT_LABELS, HEAT_OPACITY, fmtSets, heatMap, setsPerMuscle, untrained, type MuscleRange } from '../domain/muscleVolume'
import { MUSCLE_GROUPS } from '../domain/seedExercises'
import { dayKey } from '../domain/streak'
import type { Exercise, Workout, WorkoutSet } from '../domain/types'
import { BodyFigure } from './BodyFigure'

const cap = (m: string) => m[0].toUpperCase() + m.slice(1)

/** Sets per muscle over the last 7 or 30 days: body figures shaded by weekly sets, and the same numbers as a table. */
export function MuscleHeat({ workouts, sets, exercises }: { workouts: Workout[]; sets: WorkoutSet[]; exercises: Exercise[] }) {
  const [days, setDays] = useState<MuscleRange>(7)
  const [table, setTable] = useState(false)
  const [today] = useState(() => dayKey(Date.now()))
  const v = useMemo(() => setsPerMuscle(workouts, sets, exercises, today, days), [workouts, sets, exercises, today, days])
  const heat = heatMap(v, days)
  const none = untrained(v)
  const label = `Sets per muscle, last ${days} days: ${MUSCLE_GROUPS.filter((m) => v.sets[m] > 0).map((m) => `${m} ${fmtSets(v.sets[m])}`).join(', ') || 'none'}`
  return (
    <section aria-label="Muscles">
      <div className="chips" role="group" aria-label="Range">
        {([7, 30] as const).map((d) => <button key={d} className="chip" aria-pressed={d === days} onClick={() => setDays(d)}>{d} days</button>)}
      </div>
      <div className="heat-figures"><BodyFigure muscles={[]} heat={heat} label={label} /></div>
      <ul className="heat-legend" aria-hidden="true">
        {HEAT_LABELS.map((t, i) => <li key={t}><svg width="14" height="14" viewBox="0 0 14 14"><rect width="14" height="14" rx="3" fill={i ? 'var(--blue)' : 'currentColor'} opacity={HEAT_OPACITY[i]} /></svg>{t}</li>)}
      </ul>
      <p className="muted s">Working sets{days === 30 ? ', shaded by the weekly average' : ''}. Good is 10 to 20 a week; the main muscle counts 1, helpers count half.</p>
      {v.total === 0 && <p className="muted">No sets in the last {days} days.</p>}
      {v.total > 0 && none.length > 0 && <p><span className="muted">Not trained:</span> {none.map(cap).join(', ')}</p>}
      {v.unmapped > 0 && <p className="muted s">{v.unmapped} {v.unmapped === 1 ? 'set is' : 'sets are'} on exercises with no muscle data and not shown above.</p>}
      <button className="pill" aria-expanded={table} onClick={() => setTable(!table)}>{table ? 'Hide table' : 'Show table'}</button>
      {table && (
        <table className="heat-table">
          <thead><tr><th scope="col">Muscle</th><th scope="col">Sets</th><th scope="col">Level</th></tr></thead>
          <tbody>
            {MUSCLE_GROUPS.map((m) => <tr key={m}><th scope="row">{cap(m)}</th><td className="num">{fmtSets(v.sets[m])}</td><td>{HEAT_LABELS[heat[m]]}</td></tr>)}
          </tbody>
        </table>
      )}
    </section>
  )
}
