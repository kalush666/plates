import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { addExercise, linkWithNext, moveExercise, removeExercise, setTarget, unlinkExercise, type Routine } from '../domain/routines'
import { DEFAULT_SETTINGS, db, getSettings } from '../db/schema'
import { getRoutine, saveRoutine } from '../db/routines'
import type { Exercise } from '../domain/types'
import { ExercisePicker } from './ExercisePicker'
import { RestSheet } from './RestSheet'
import { formatClock } from '../domain/logger'
import { restSecFor } from '../domain/rest'
import { ExerciseThumb } from './ExerciseThumb'
import { Glyph, Icon } from './icons'

export function RoutineEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const routine = useLiveQuery(() => getRoutine(id), [id])
  const library = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), [], new Map<string, Exercise>())
  const [name, setName] = useState<string>()
  const [picking, setPicking] = useState(false)
  const [restFor, setRestFor] = useState<string>()
  const { restDefaultSec } = useLiveQuery(getSettings, [], DEFAULT_SETTINGS)
  if (!routine) return null

  // Same rule as the workout screen: read the latest row inside a transaction, apply a pure fn, write back.
  const edit = (fn: (r: Routine) => Routine) => db.transaction('rw', db.templates, async () => {
    const cur = await getRoutine(id)
    if (cur) await saveRoutine(fn(cur))
  })

  return (
    <>
      <button className="back" aria-label="Back to Workouts" onClick={onClose}><Glyph name="back" />Workouts</button>
      <h1 className="sr-only">Edit routine</h1>
      <input
        className="title-input h1" aria-label="Routine name" value={name ?? routine.name}
        onChange={(e) => { const next = e.target.value; setName(next); void edit((r) => ({ ...r, name: next })) }}
      />
      {routine.exercises.length === 0 && (
        <div className="empty-state">
          <Icon name="workouts" size={32} />
          <p className="num">No exercises yet</p>
          <p className="muted">Add the lifts for this routine, then set sets and reps.</p>
        </div>
      )}
      {routine.exercises.map((e, i) => {
        const ex = library.get(e.exerciseId)
        const nm = ex?.name ?? 'Exercise'
        const next = routine.exercises[i + 1]
        return (
          <section key={e.exerciseId} className={`ex-card plain${e.groupId ? ' grouped' : ''}`} aria-label={e.groupId ? `${nm}, superset` : nm}>
            <div className="ex-head static">
              {ex && <ExerciseThumb exercise={ex} />}
              <h2 className="grow">{nm}</h2>
              <button className="icon-btn bare" disabled={i === 0} onClick={() => edit((r) => moveExercise(r, e.exerciseId, -1))} aria-label={`Move ${nm} up`}><Glyph name="up" /></button>
              <button className="icon-btn bare" disabled={i === routine.exercises.length - 1} onClick={() => edit((r) => moveExercise(r, e.exerciseId, 1))} aria-label={`Move ${nm} down`}><Glyph name="down" /></button>
              <button className="icon-btn bare" onClick={() => edit((r) => removeExercise(r, e.exerciseId))} aria-label={`Remove ${nm}`}><Glyph name="x" /></button>
            </div>
            <div className="targets">
              <label>Sets <input className="search num-in" type="number" inputMode="numeric" min={1} max={30} value={e.targetSets}
                onChange={(ev) => { const v = ev.target.valueAsNumber; if (v >= 1) void edit((r) => setTarget(r, e.exerciseId, { targetSets: v })) }} /></label>
              <label>Reps <input className="search num-in" type="number" inputMode="numeric" min={1} max={30} value={e.targetReps}
                onChange={(ev) => { const v = ev.target.valueAsNumber; if (v >= 1) void edit((r) => setTarget(r, e.exerciseId, { targetReps: v })) }} /></label>
              <button className="tool" aria-label={`Rest ${formatClock(restSecFor(ex, restDefaultSec))}${ex?.restSec ? '' : ' (default)'} for ${nm}`} onClick={() => setRestFor(e.exerciseId)}>
                <Glyph name="timer" />Rest {formatClock(restSecFor(ex, restDefaultSec))}
              </button>
              {next && !(e.groupId && next.groupId === e.groupId) && (
                <button className="tool" aria-label={`Superset ${nm} with ${library.get(next.exerciseId)?.name ?? 'next exercise'}`} onClick={() => edit((r) => linkWithNext(r, e.exerciseId, crypto.randomUUID()))}><Glyph name="link" />Superset</button>
              )}
              {e.groupId && <button className="tool" aria-label={`Unlink ${nm} from superset`} onClick={() => edit((r) => unlinkExercise(r, e.exerciseId))}><Glyph name="unlink" />Unlink</button>}
            </div>
          </section>
        )
      })}
      <div className="bottom-action"><button className="btn" onClick={() => setPicking(true)}>Add exercise</button></div>
      {restFor && <RestSheet exerciseId={restFor} name={library.get(restFor)?.name ?? 'this exercise'} restSec={library.get(restFor)?.restSec} defaultSec={restDefaultSec} onClose={() => setRestFor(undefined)} />}
      {picking && <ExercisePicker onPick={(exId) => { setPicking(false); void edit((r) => addExercise(r, exId)) }} onClose={() => setPicking(false)} />}
    </>
  )
}
