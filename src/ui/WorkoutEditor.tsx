import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, db, getSettings } from '../db/schema'
import { setNoteText, setTypeLabel, setTypeOf } from '../domain/setTypes'
import { toDisplay, toKg } from '../domain/units'
import { removeLoggedSet, renameWorkout, setLoggedExerciseNote, updateLoggedSet } from '../db/workoutEdit'
import { MAX_EXERCISE_NOTE } from '../domain/exerciseEdit'
import { Glyph } from './icons'
import { Sheet } from './Sheet'

/** Sheet to fix a logged workout: name, each set's weight and reps, remove a set. */
export function WorkoutEditor({ workoutId, onClose }: { workoutId: string; onClose: () => void }) {
  const data = useLiveQuery(async () => {
    const [w, sets, ex] = await Promise.all([db.workouts.get(workoutId), db.sets.where('workoutId').equals(workoutId).toArray(), db.exercises.toArray()])
    return { w, sets: sets.sort((a, b) => a.order - b.order), names: new Map(ex.map((e) => [e.id, e.name])) }
  }, [workoutId])
  const { unit } = useLiveQuery(getSettings, [], DEFAULT_SETTINGS)
  const [name, setName] = useState<string>()
  const gone = data !== undefined && !data.w
  useEffect(() => { if (gone) onClose() }, [gone, onClose])
  if (!data || !data.w) return null
  const exIds = [...new Set(data.sets.map((s) => s.exerciseId))]
  return (
    <Sheet label="Edit workout" onClose={onClose} footer={<button className="pill primary grow" onClick={onClose}>Done</button>}>
      <label className="field-label" htmlFor="we-name">Name</label>
      <input id="we-name" className="search" aria-label="Workout name" value={name ?? data.w.name}
        onChange={(e) => { const v = e.target.value; setName(v); void renameWorkout(workoutId, v) }} />
      <div className="edit-head" aria-hidden="true"><span>Exercise</span><span>{unit}</span><span>Reps</span><span /></div>
      <ul className="list flat">
        {data.sets.map((s) => (
          <li key={s.id} className="row static edit-row">
            <span className="grow stack"><span>{data.names.get(s.exerciseId) ?? 'Exercise'}</span>{(setTypeOf(s) !== 'normal' || setNoteText(s)) && <span className="muted s">{[setTypeOf(s) !== 'normal' ? setTypeLabel(setTypeOf(s)) : '', setNoteText(s)].filter(Boolean).join(' · ')}</span>}</span>
            <input className="search num-in" type="number" inputMode="decimal" step={0.5} min={0} aria-label={`${data.names.get(s.exerciseId)} weight ${unit}`}
              defaultValue={toDisplay(s.weightKg, unit)} key={unit} onBlur={(e) => { const v = e.target.valueAsNumber; if (v >= 0) void updateLoggedSet(s.id, { weightKg: toKg(v, unit) }) }} />
            <input className="search num-in" type="number" inputMode="numeric" min={0} aria-label={`${data.names.get(s.exerciseId)} reps`}
              defaultValue={s.reps} onBlur={(e) => { const v = e.target.valueAsNumber; if (v >= 0) void updateLoggedSet(s.id, { reps: Math.round(v) }) }} />
            <button className="icon-btn bare" aria-label="Remove set" onClick={() => removeLoggedSet(s.id)}><Glyph name="x" /></button>
          </li>
        ))}
      </ul>
      {exIds.length > 0 && (
        <div className="ex-notes-edit">
          <h3 className="section">Exercise notes</h3>
          {exIds.map((id) => (
            <input key={id} className="search" maxLength={MAX_EXERCISE_NOTE} aria-label={`Note for ${data.names.get(id) ?? 'Exercise'}`} placeholder={`Note for ${data.names.get(id) ?? 'Exercise'}`}
              defaultValue={data.w!.exerciseNotes?.[id] ?? ''} onChange={(e) => { const v = e.target.value; void setLoggedExerciseNote(workoutId, id, v) }} />
          ))}
        </div>
      )}
    </Sheet>
  )
}
