import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { dayRange, plannedFor } from '../domain/calendar'
import { draftFromSets, startDraft } from '../domain/logger'
import { musclesOfSets } from '../domain/muscles'
import { routineMuscles } from '../domain/routines'
import { keyToTime } from '../domain/streak'
import { toDisplay } from '../domain/units'
import { db, getSettings } from '../db/schema'
import { beginDraft, deleteWorkout, restoreWorkout } from '../db/repo'
import { listRoutines, startRoutine } from '../db/routines'
import { setPlan, toggleRestDay } from '../db/schedule'
import { BodyFigure } from './BodyFigure'
import { ExerciseThumb } from './ExerciseThumb'
import { Sheet } from './Sheet'
import { useUndo } from './undo'
import { WorkoutEditor } from './WorkoutEditor'

const fmtDate = (k: string) => new Date(keyToTime(k)).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })

/** The selected day: what was done, what is planned, and the one action that fits. */
export function DayCard({ date, today, onStartCard }: { date: string; today: string; onStartCard?: (has: boolean) => void }) {
  const offerUndo = useUndo()
  const [choosing, setChoosing] = useState(false)
  const [editing, setEditing] = useState<string>()
  const data = useLiveQuery(async () => {
    const [from, to] = dayRange(date)
    const [workouts, rest, plan, routines, exercises, settings] = await Promise.all([
      db.workouts.where('startedAt').between(from, to, true, false).toArray(),
      db.restDays.get(date), db.plan.get(date), listRoutines(), db.exercises.toArray(), getSettings(),
    ])
    const sets = (await Promise.all(workouts.map((w) => db.sets.where('workoutId').equals(w.id).toArray()))).flat()
    return { workouts, sets, isRest: !!rest, plans: new Map(plan ? [[date, plan.templateId]] : []), routines, exercises, settings }
  }, [date])
  // Tell Home when the card has its own Start button, so the screen never shows two Start actions.
  const hasStart = !!data && date === today && data.workouts.length === 0 && !data.isRest
    && !!data.routines.find((r) => r.id === plannedFor(date, data.plans, data.settings.schedule))
  useEffect(() => { onStartCard?.(hasStart); return () => onStartCard?.(false) }, [hasStart, onStartCard])
  if (!data) return null

  const { workouts, sets, isRest, routines, exercises, settings } = data
  const plannedId = plannedFor(date, data.plans, settings.schedule)
  const planned = routines.find((r) => r.id === plannedId)
  const isToday = date === today, isPast = date < today

  const repeat = async (id: string, name: string) => {
    const past = sets.filter((s) => s.workoutId === id)
    await beginDraft(draftFromSets(crypto.randomUUID(), name, Date.now(), past, () => crypto.randomUUID()))
  }
  const remove = async (id: string) => {
    const removed = await deleteWorkout(id)
    if (removed) offerUndo('Workout deleted', () => restoreWorkout(removed))
  }
  const logHere = () => beginDraft(startDraft(crypto.randomUUID(), planned?.name ?? 'Workout', keyToTime(date)))
  const rest = async () => {
    const nowRest = await toggleRestDay(date)
    offerUndo(nowRest ? 'Marked as rest day' : 'Rest day removed', () => toggleRestDay(date))
  }

  return (
    <section aria-label={fmtDate(date)} className="daycard">
      <h2 className="section">{isToday ? 'Today' : fmtDate(date)}</h2>
      {workouts.map((w) => {
        const mine = sets.filter((s) => s.workoutId === w.id)
        const vol = mine.filter((s) => !s.isWarmup).reduce((a, s) => a + s.weightKg * s.reps, 0)
        const mins = w.endedAt > w.startedAt ? Math.round((w.endedAt - w.startedAt) / 60000) : 0
        return (
          <div key={w.id} className="card daily">
            <div className="grow">
              <strong>{w.name}</strong>
              <p className="muted">Complete{mins > 0 && ` · ${mins}m`} · {mine.length} {mine.length === 1 ? 'set' : 'sets'} · {Math.round(toDisplay(vol, settings.unit))} {settings.unit}</p>
              <p className="muted">{musclesOfSets(mine, exercises).join(', ')}</p>
              <div className="card-actions">
                <button className="link" onClick={() => setEditing(w.id)}>Edit</button>
                <button className="link" onClick={() => repeat(w.id, w.name)}>Repeat</button>
                <button className="link" onClick={() => remove(w.id)}>Delete</button>
              </div>
            </div>
            <BodyFigure muscles={musclesOfSets(mine, exercises)} />
          </div>
        )
      })}
      {workouts.length === 0 && isRest && (
        <div className="card daily"><div className="grow"><strong>Rest day</strong><p className="muted">Counts toward your streak.</p></div></div>
      )}
      {workouts.length === 0 && !isRest && planned && (
        <div className="card daily">
          <div className="grow">
            <strong>{planned.name}</strong>
            <p className="muted">
              {isPast ? 'Missed · ' : ''}{planned.exercises.length} exercises
              {routineMuscles(planned, exercises).length > 0 && ` · ${routineMuscles(planned, exercises).slice(0, 4).join(', ')}`}
            </p>
            <ul className="mini-list">
              {planned.exercises.slice(0, 4).map((pe) => {
                const ex = exercises.find((e) => e.id === pe.exerciseId)
                return ex ? <li key={pe.exerciseId}><ExerciseThumb exercise={ex} /><span className="mini-name">{ex.name}</span><small className="muted">{pe.targetSets}×{pe.targetReps}</small></li> : null
              })}
              {planned.exercises.length > 4 && <li className="muted">+{planned.exercises.length - 4} more</li>}
            </ul>
            <div className="card-actions">
              {isToday && <button className="btn" aria-label={`Start ${planned.name}`} onClick={() => void startRoutine(planned.id)}>Start</button>}
              <button className="link" onClick={() => setChoosing(true)}>Change</button>
            </div>
          </div>
          <BodyFigure muscles={routineMuscles(planned, exercises)} />
        </div>
      )}
      {workouts.length === 0 && !isRest && !planned && (
        <div className="card daily">
          <div className="grow">
            <strong>{isPast ? 'No workout' : 'Nothing planned'}</strong>
            <div className="card-actions">
              <button className="link" onClick={() => setChoosing(true)}>Choose routine</button>
              {isPast && <button className="link" onClick={logHere}>Log a workout</button>}
            </div>
          </div>
        </div>
      )}
      {!isRest && workouts.length === 0 && date <= today && <button className="link" onClick={rest}>Mark as rest day</button>}
      {isRest && <button className="link" onClick={rest}>Remove rest day</button>}

      {editing && <WorkoutEditor workoutId={editing} onClose={() => setEditing(undefined)} />}
      {choosing && (
        <Sheet label="Choose routine" onClose={() => setChoosing(false)}>
          <p className="muted sheet-sub">{fmtDate(date)}</p>
          <ul className="list flat">
            {routines.map((r) => <li key={r.id}><button className="row" onClick={async () => { await setPlan(date, r.id); setChoosing(false) }}>{r.name}</button></li>)}
            <li><button className="row" onClick={async () => { await setPlan(date, null); setChoosing(false) }}>No workout</button></li>
            <li><button className="row" onClick={async () => { await setPlan(date, undefined); setChoosing(false) }}>Follow weekly schedule</button></li>
          </ul>
        </Sheet>
      )}
    </section>
  )
}
