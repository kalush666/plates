import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { createCustomExercise } from '../db/seed'
import { db } from '../db/schema'
import { searchExercises, validateCustomName } from '../domain/exercises'
import { EQUIPMENT, MUSCLE_GROUPS } from '../domain/seedExercises'
import type { ExerciseKind } from '../domain/types'

const KINDS: ExerciseKind[] = ['weighted', 'bodyweight', 'assisted']

export function ExercisePicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string | undefined>()
  const [creating, setCreating] = useState(false)
  const all = useLiveQuery(() => db.exercises.toArray(), [], [])
  const shown = searchExercises(all, q, muscle)

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet tall" role="dialog" aria-label="Add exercise" onClick={(e) => e.stopPropagation()}>
        {creating ? (
          <CreateForm initialName={q} existing={all} onCancel={() => setCreating(false)} onCreated={onPick} />
        ) : (
          <>
            <input className="search" type="search" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="chips" role="group" aria-label="Filter by muscle group">
              {[undefined, ...MUSCLE_GROUPS].map((m) => (
                <button key={m ?? 'all'} className="chip" aria-pressed={m === muscle} onClick={() => setMuscle(m)}>{m ?? 'All'}</button>
              ))}
            </div>
            <ul className="list">
              {shown.map((e) => (
                <li key={e.id}>
                  <button className="row" onClick={() => onPick(e.id)}>
                    <span>{e.name}{e.isCustom && <span className="muted"> · custom</span>}</span>
                    <span className="muted">{e.muscleGroups[0]}</span>
                  </button>
                </li>
              ))}
              <li><button className="row" onClick={() => setCreating(true)}>{q.trim() ? `Create “${q.trim()}”` : 'Create custom exercise'}</button></li>
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

function CreateForm({ initialName, existing, onCancel, onCreated }: {
  initialName: string; existing: Parameters<typeof validateCustomName>[1]
  onCancel: () => void; onCreated: (id: string) => void
}) {
  const [name, setName] = useState(initialName.trim())
  const [kind, setKind] = useState<ExerciseKind>('weighted')
  const [equipment, setEquipment] = useState<string>('barbell')
  const [groups, setGroups] = useState<string[]>([])
  const [error, setError] = useState('')

  const save = async () => {
    const err = validateCustomName(name, existing) ?? (groups.length ? null : 'Pick at least one muscle group.')
    if (err) return setError(err)
    onCreated(await createCustomExercise({ name, muscleGroups: groups, equipment, kind }))
  }
  const toggle = (m: string) => setGroups((g) => (g.includes(m) ? g.filter((x) => x !== m) : [...g, m]))

  return (
    <div className="form">
      <input className="search" aria-label="Exercise name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <p className="muted">Type</p>
      <div className="chips">
        {KINDS.map((k) => <button key={k} className="chip" aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}
      </div>
      <p className="muted">Equipment</p>
      <div className="chips">
        {EQUIPMENT.map((x) => <button key={x} className="chip" aria-pressed={x === equipment} onClick={() => setEquipment(x)}>{x}</button>)}
      </div>
      <p className="muted">Muscle groups</p>
      <div className="chips wrap">
        {MUSCLE_GROUPS.map((m) => <button key={m} className="chip" aria-pressed={groups.includes(m)} onClick={() => toggle(m)}>{m}</button>)}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      <div className="actions inline">
        <button className="btn secondary" onClick={onCancel}>Back</button>
        <button className="btn" onClick={save}>Create and add</button>
      </div>
    </div>
  )
}
