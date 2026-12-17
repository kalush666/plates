import { useLiveQuery } from 'dexie-react-hooks'
import { loadRecap } from '../db/recap'
import { keyToTime } from '../domain/streak'
import { toDisplay } from '../domain/units'
import { volumeChangePct } from '../domain/weekSummary'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const fmt = (k: string) => new Date(keyToTime(k)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const STATE_TEXT = { workout: 'workout', rest: 'rest day', none: 'nothing logged' }

/** One Sunday to Saturday week: goal, days, volume, PRs, XP and the best lift. Reads the log, shows only. */
export function WeekRecap({ start }: { start: string }) {
  const data = useLiveQuery(() => loadRecap(start), [start])
  if (!data) return null
  const { summary: s, names, unit } = data
  const change = volumeChangePct(s)
  const vol = Math.round(toDisplay(s.volumeKg, unit)).toLocaleString()
  return (
    <section className="recap" aria-label={`Week of ${fmt(s.start)} to ${fmt(s.end)}`}>
      <p className="recap-range">{fmt(s.start)} – {fmt(s.end)}</p>
      <p className="recap-goal"><span className="num">{s.workouts}</span> of {s.goal} workouts{s.goalMet ? ' · goal met' : ''}</p>
      <ul className="recap-days" aria-label="Days of the week">
        {s.days.map((d) => (
          <li key={d.date} className={`recap-day ${d.state}`} aria-label={`${WEEKDAYS[new Date(keyToTime(d.date)).getDay()]}: ${STATE_TEXT[d.state]}`}>
            <span aria-hidden="true">{WEEKDAYS[new Date(keyToTime(d.date)).getDay()][0]}</span>
          </li>
        ))}
      </ul>
      <dl className="stats recap-stats">
        <div><dt>Rest days</dt><dd className="num">{s.restDays}</dd></div>
        <div><dt>Sets</dt><dd className="num">{s.sets}</dd></div>
        <div><dt>PRs</dt><dd className="num">{s.prs}</dd></div>
        <div><dt>Volume ({unit})</dt><dd className="num">{vol}</dd></div>
        <div><dt>XP</dt><dd className="num">{s.xp}</dd></div>
        <div><dt>Vs last week</dt><dd className="num">{change === undefined ? '–' : `${change > 0 ? '+' : ''}${change}%`}</dd></div>
      </dl>
      {s.best && (
        <p className="recap-best"><span className="muted">Best lift</span> <span className="t">{names.get(s.best.exerciseId) ?? 'Exercise'}</span> <span className="num">{s.best.weightKg > 0 ? `${toDisplay(s.best.weightKg, unit)} ${unit} × ${s.best.reps}` : `${s.best.reps} reps`}</span></p>
      )}
      {s.workouts + s.restDays === 0 && <p className="muted">Nothing logged this week.</p>}
    </section>
  )
}
