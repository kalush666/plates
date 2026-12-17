import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../db/schema'
import { removeLoggedSet, renameWorkout, updateLoggedSet } from '../db/workoutEdit'

/** Sheet to fix a logged workout: name, each set's weight and reps, remove a set. */
export function WorkoutEditor({ workoutId, onClose }: { workoutId: string; onClose: () => void }) {
  const data = useLiveQuery(async () => {
    const [w, sets, ex] = await Promise.all([db.workouts.get(workoutId), db.sets.where('workoutId').equals(workoutId).toArray(), db.exercises.toArray()])
    return { w, sets: sets.sort((a, b) => a.order - b.order), names: new Map(ex.map((e) => [e.id, e.name])) }
  }, [workoutId])
  const [name, setName] = useState<string>()
  const gone = data !== undefined && !data.w
  useEffect(() => { if (gone) onClose() }, [gone, onClose])
  if (!data || !data.w) return null
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet tall editor" role="dialog" aria-label="Edit workout" onClick={(e) => e.stopPropagation()}>
        <input className="search" aria-label="Workout name" value={name ?? data.w.name}
          onChange={(e) => { const v = e.target.value; setName(v); void renameWorkout(workoutId, v) }} />
        <ul className="list">
          {data.sets.map((s) => (
            <li key={s.id} className="row static edit-row">
              <span className="grow">{data.names.get(s.exerciseId) ?? 'Exercise'}{s.isWarmup && <small className="muted"> warm-up</small>}</span>
              <input className="search num-in" type="number" inputMode="decimal" step={0.5} min={0} aria-label={`${data.names.get(s.exerciseId)} weight kg`}
                defaultValue={s.weightKg} onBlur={(e) => { const v = e.target.valueAsNumber; if (v >= 0) void updateLoggedSet(s.id, { weightKg: v }) }} />
              <input className="search num-in" type="number" inputMode="numeric" min={0} aria-label={`${data.names.get(s.exerciseId)} reps`}
                defaultValue={s.reps} onBlur={(e) => { const v = e.target.valueAsNumber; if (v >= 0) void updateLoggedSet(s.id, { reps: Math.round(v) }) }} />
              <button className="x" aria-label="Remove set" onClick={() => removeLoggedSet(s.id)}>×</button>
            </li>
          ))}
        </ul>
        <button className="btn" onClick={onClose}>Done</button>
      </div>
    </div>
  )
}
