import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db, getSettings } from '../db/schema'
import { exerciseSeries, seriesStats, weeklyCounts, type Metric } from '../domain/progress'
import { toDisplay } from '../domain/units'
import { Chart } from './Chart'
import { ExerciseHistorySheet } from './ExerciseHistorySheet'
import { Glyph, Icon } from './icons'
import { MuscleHeat } from './MuscleHeat'
import { Select } from './Select'

const METRICS: { id: Metric; label: string }[] = [
  { id: 'e1rm', label: 'Est. 1RM' }, { id: 'heaviest', label: 'Heaviest' }, { id: 'volume', label: 'Volume' },
]

export function Progress() {
  const data = useLiveQuery(async () => {
    const [workouts, sets, exercises, settings] = await Promise.all([db.workouts.toArray(), db.sets.toArray(), db.exercises.toArray(), getSettings()])
    const logged = new Set(sets.filter((s) => !s.isWarmup).map((s) => s.exerciseId))
    const weekly = weeklyCounts(workouts.map((w) => w.startedAt), 12, Date.now())
    return { workouts, sets, exercises, settings, weekly, logged: exercises.filter((e) => logged.has(e.id)).sort((a, b) => a.name.localeCompare(b.name)) }
  })
  const [picked, setPicked] = useState<string>()
  const [metric, setMetric] = useState<Metric>('e1rm')
  const [historyOf, setHistoryOf] = useState<string>()

  const exercise = data && (data.logged.find((e) => e.id === picked) ?? data.logged[0])
  const unit = data?.settings.unit ?? 'kg'
  const points = useMemo(
    () => (data && exercise ? exerciseSeries(data.workouts, data.sets, exercise.id, exercise.kind, metric, data.settings.bodyweightKg) : []),
    [data, exercise, metric],
  )
  const shownPoints = useMemo(() => points.map((p) => ({ ...p, v: toDisplay(p.v, unit) })), [points, unit])
  const stats = seriesStats(shownPoints)
  const fmt = useMemo(() => (v: number) => String(Math.round(v)), [])
  const fmtInt = useMemo(() => (v: number) => (Number.isInteger(v) ? String(v) : ''), [])

  if (!data) return null
  if (!data.workouts.length) return (
    <>
      <h1>Progress</h1>
      <section className="empty-state" aria-label="No data yet">
        <Icon name="progress" size={32} />
        <p className="num">Nothing to chart yet</p>
        <p className="muted">Finish a workout and your weekly count and lifts show up here.</p>
      </section>
    </>
  )

  const metricLabel = METRICS.find((m) => m.id === metric)!.label
  return (
    <>
      <h1>Progress</h1>
      <h2 className="section">Workouts per week</h2>
      <Chart points={data.weekly} bars label="Workouts per week, last 12 weeks" format={fmtInt} />
      <p className="muted">Goal: {data.settings.weeklyGoal} a week</p>

      <h2 className="section">Muscles</h2>
      <MuscleHeat workouts={data.workouts} sets={data.sets} exercises={data.exercises} />

      <h2 className="section">Exercise</h2>
      <div className="row-actions">
        <Select aria-label="Exercise" value={exercise?.id ?? ''} onChange={(e) => setPicked(e.target.value)}>
          {data.logged.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Select>
        {exercise && <button className="pill" onClick={() => setHistoryOf(exercise.id)}><Glyph name="history" size={18} />History</button>}
      </div>
      <div className="chips" role="group" aria-label="Metric">
        {METRICS.map((m) => <button key={m.id} className="chip" aria-pressed={m.id === metric} onClick={() => setMetric(m.id)}>{m.label}</button>)}
      </div>
      {stats ? (
        <>
          <Chart points={shownPoints} label={`${metricLabel} for ${exercise!.name} over time`} format={fmt} />
          <dl className="stats">
            <div><dt>Latest</dt><dd className="num">{stats.latest}</dd></div>
            <div><dt>Best</dt><dd className="num">{stats.best}</dd></div>
            <div><dt>Change</dt><dd className="num">{stats.change > 0 ? '+' : ''}{Math.round(stats.change * 10) / 10}</dd></div>
          </dl>
          <p className="muted">{metricLabel} in {unit}, one point per workout. {points.length} {points.length === 1 ? 'workout' : 'workouts'}.</p>
        </>
      ) : (
        <section className="empty-state" aria-label="No weighted sets">
          <Icon name="progress" size={32} />
          <p className="num">No weighted sets yet</p>
          <p className="muted">Log this exercise with a weight and its chart appears here.</p>
        </section>
      )}
      {historyOf && <ExerciseHistorySheet exerciseId={historyOf} onClose={() => setHistoryOf(undefined)} />}
    </>
  )
}
