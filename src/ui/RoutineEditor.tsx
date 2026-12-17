import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { addExercise, moveExercise, removeExercise, setTarget, type Routine } from '../domain/routines'
import { db } from '../db/schema'
import { getRoutine, saveRoutine } from '../db/routines'
import { ExercisePicker } from './ExercisePicker'

export function RoutineEditor({ id, onClose }: { id: string; onClose: () => void }) {
  const routine = useLiveQuery(() => getRoutine(id), [id])
  const names = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e.name])), [], new Map<string, string>())
  const [name, setName] = useState<string>()
  const [picking, setPicking] = useState(false)
  if (!routine) return null

  // Same rule as the workout screen: read the latest row inside a transaction, apply a pure fn, write back.
  const edit = (fn: (r: Routine) => Routine) => db.transaction('rw', db.templates, async () => {
    const cur = await getRoutine(id)
    if (cur) await saveRoutine(fn(cur))
  })

  return (
    <>
      <button className="link back" onClick={onClose}>‹ Workouts</button>
      <input
        className="title-input h1" aria-label="Routine name" value={name ?? routine.name}
        onChange={(e) => { const next = e.target.value; setName(next); void edit((r) => ({ ...r, name: next })) }}
      />
      {routine.exercises.length === 0 && <p className="muted">No exercises yet.</p>}
      {routine.exercises.map((e, i) => (
        <section key={e.exerciseId} className="exercise">
          <h2>{names.get(e.exerciseId) ?? 'Exercise'}</h2>
          <div className="targets">
            <label>Sets <input className="search num-in" type="number" inputMode="numeric" min={1} max={30} value={e.targetSets}
              onChange={(ev) => { const v = ev.target.valueAsNumber; if (v >= 1) void edit((r) => setTarget(r, e.exerciseId, { targetSets: v })) }} /></label>
            <label>Reps <input className="search num-in" type="number" inputMode="numeric" min={1} max={30} value={e.targetReps}
              onChange={(ev) => { const v = ev.target.valueAsNumber; if (v >= 1) void edit((r) => setTarget(r, e.exerciseId, { targetReps: v })) }} /></label>
          </div>
          <div className="card-actions">
            <button className="link" disabled={i === 0} onClick={() => edit((r) => moveExercise(r, e.exerciseId, -1))} aria-label={`Move ${names.get(e.exerciseId)} up`}>Up</button>
            <button className="link" disabled={i === routine.exercises.length - 1} onClick={() => edit((r) => moveExercise(r, e.exerciseId, 1))} aria-label={`Move ${names.get(e.exerciseId)} down`}>Down</button>
            <button className="link" onClick={() => edit((r) => removeExercise(r, e.exerciseId))} aria-label={`Remove ${names.get(e.exerciseId)}`}>Remove</button>
          </div>
        </section>
      ))}
      <div className="bottom-action"><button className="btn" onClick={() => setPicking(true)}>Add exercise</button></div>
      {picking && <ExercisePicker onPick={(exId) => { setPicking(false); void edit((r) => addExercise(r, exId)) }} onClose={() => setPicking(false)} />}
    </>
  )
}
