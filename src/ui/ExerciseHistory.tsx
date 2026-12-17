import { setTypeLabel, setTypeMark } from '../domain/setTypes'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { loadExerciseHistory } from '../db/history'
import { toDisplay } from '../domain/units'
import { Chart } from './Chart'
import { Sheet } from './Sheet'

const fmtDate = (t: number) => {
  const d = new Date(t)
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) })
}

/** Every past session of one exercise: records, e1RM chart and the sets, newest first. Read-only. */
export default function ExerciseHistory({ exerciseId, onClose }: { exerciseId: string; onClose: () => void }) {
  const data = useLiveQuery(() => loadExerciseHistory(exerciseId), [exerciseId])
  const unit = data?.unit ?? 'kg'
  const points = useMemo(() => (data?.e1rmSeries ?? []).map((p) => ({ ...p, v: toDisplay(p.v, unit) })), [data, unit])
  const fmt = useMemo(() => (v: number) => String(Math.round(v)), [])
  if (!data) return null
  const { records, sessions } = data
  const w = (kg: number) => toDisplay(kg, unit)
  return (
    <Sheet label={`${data.exercise?.name ?? 'Exercise'} history`} onClose={onClose} fixedHeight>
      {sessions.length === 0 ? (
        <div className="empty-state">
          <p className="num">No history yet</p>
          <p className="muted">Finish a workout with this exercise and every session shows up here.</p>
        </div>
      ) : (
        <>
          <dl className="stats" aria-label="Records">
            <div><dt>Est. 1RM</dt><dd className="num">{records.e1rm ? <>{w(records.e1rm.value)} <span className="unit">{unit}</span></> : '–'}</dd></div>
            <div><dt>Heaviest</dt><dd className="num">{records.heaviest ? <>{w(records.heaviest.value)} <span className="unit">{unit}</span></> : '–'}</dd></div>
            <div><dt>Best volume</dt><dd className="num">{records.volume ? <>{Math.round(w(records.volume.value))} <span className="unit">{unit}</span></> : '–'}</dd></div>
          </dl>
          <p className="muted s">Warm-ups never count.</p>
          {points.length > 1 && <Chart points={points} label={`Estimated 1RM for ${data.exercise?.name ?? 'exercise'} over time`} format={fmt} />}
          <h3 className="section">Sessions</h3>
          <ul className="list flat hist">
            {sessions.map((s) => (
              <li key={s.workoutId} className="hist-sess">
                <div className="hist-head">
                  <span className="t">{fmtDate(s.startedAt)}</span>
                  <span className="muted s">{s.name}{s.volumeKg > 0 ? ` · ${Math.round(w(s.volumeKg))} ${unit}` : ''}</span>
                  {s.volumePr && <span className="pr-pill">Volume PR</span>}
                </div>
                {s.note && <p className="muted s hist-exnote"><span className="sr-only">Note: </span>{s.note}</p>}
                <ul className="hist-sets">
                  {s.sets.map((x) => (
                    <li key={x.id} className={x.isWarmup ? 'warm' : undefined}>
                      {x.setType !== 'normal' && <><span aria-hidden="true">{setTypeMark(x.setType)} </span><span className="sr-only">{setTypeLabel(x.setType)} </span></>}
                      <span className="num">{w(x.weightKg)} × {x.reps}</span>
                      {x.rpe !== undefined && <span className="muted s"> @{x.rpe}</span>}
                      {x.prs.length > 0 && <span className="pr-pill">PR</span>}
                      {x.note && <span className="muted s hist-note"> {x.note}</span>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      )}
    </Sheet>
  )
}
