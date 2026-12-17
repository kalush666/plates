import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { createCustomExercise } from '../db/seed'
import { db } from '../db/schema'
import { groupByLetter, recentExercises, searchExercises, validateCustomName } from '../domain/exercises'
import { EQUIPMENT, MUSCLE_GROUPS } from '../domain/seedExercises'
import type { ExerciseKind } from '../domain/types'
import { ExerciseThumb } from './ExerciseThumb'
import { Glyph } from './icons'
import { Select } from './Select'
import { Sheet } from './Sheet'

const equipmentOf = (list: { equipment: string }[]) => [...new Set(list.map((e) => e.equipment))].sort()
const KINDS: ExerciseKind[] = ['weighted', 'bodyweight', 'assisted']

export function ExercisePicker({ onPick, onClose, title = 'Add exercise', initialMuscle }: { onPick: (id: string) => void; onClose: () => void; title?: string; initialMuscle?: string }) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<string | undefined>(initialMuscle)
  const [equipment, setEquipment] = useState<string | undefined>()
  const [creating, setCreating] = useState(false)
  const all = useLiveQuery(() => db.exercises.toArray(), [], [])
  const usage = useLiveQuery(async () => (await db.sets.orderBy('completedAt').reverse().limit(200).toArray()).map((s) => s.exerciseId), [], [] as string[])
  const shown = searchExercises(all, q, muscle, equipment)
  const browsing = !q.trim() && !muscle && !equipment
  const recent = browsing ? recentExercises(usage, all, 5) : []
  const row = (e: (typeof all)[number]) => (
    <li key={e.id}>
      <button className="row" onClick={() => onPick(e.id)}>
        <span className="row-label"><ExerciseThumb exercise={e} /><span className="stack"><span>{e.name}{e.isCustom && <span className="muted"> · custom</span>}</span><span className="muted s">{e.muscleGroups[0]}</span></span></span>
      </button>
    </li>
  )

  return (
    <Sheet label={title} onClose={onClose} fixedHeight bare>
      {creating ? (
        <CreateForm initialName={q} existing={all} onCancel={() => setCreating(false)} onCreated={onPick} />
      ) : (
        <>
          <div className="pick-tools">
            <input className="search" type="search" aria-label="Search exercises" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="filters">
              <Select aria-label="Muscle" value={muscle ?? ''} onChange={(e) => setMuscle(e.target.value || undefined)}>
                <option value="">All muscles</option>
                {MUSCLE_GROUPS.map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
              <Select aria-label="Equipment" value={equipment ?? ''} onChange={(e) => setEquipment(e.target.value || undefined)}>
                <option value="">All equipment</option>
                {equipmentOf(all).map((eq) => <option key={eq} value={eq}>{eq}</option>)}
              </Select>
            </div>
          </div>
          <div className="sheet-body pick">
            <ul className="list flat">
              {recent.length > 0 && <li className="letter" aria-hidden="true">Recent</li>}
              {recent.map(row)}
              {browsing
                ? groupByLetter(shown).map((g) => (
                  <li key={g.letter} className="group"><div className="letter" aria-hidden="true">{g.letter}</div><ul className="list flat">{g.items.map(row)}</ul></li>
                ))
                : shown.map(row)}
              <li><button className="row create" onClick={() => setCreating(true)}><Glyph name="plus" />{q.trim() ? `Create “${q.trim()}” as custom exercise` : 'Create custom exercise'}</button></li>
            </ul>
          </div>
        </>
      )}
    </Sheet>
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
    <>
      <div className="sheet-body form">
        <label className="field-label" htmlFor="ex-name">Name</label>
        <input id="ex-name" className="search" placeholder="Exercise name" value={name} onChange={(e) => setName(e.target.value)} />
        <p className="field-label" id="ex-type">Type</p>
        <div className="chips wrap" role="group" aria-labelledby="ex-type">
          {KINDS.map((k) => <button key={k} className="chip" aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}
        </div>
        <p className="field-label" id="ex-eq">Equipment</p>
        <div className="chips wrap" role="group" aria-labelledby="ex-eq">
          {EQUIPMENT.map((x) => <button key={x} className="chip" aria-pressed={x === equipment} onClick={() => setEquipment(x)}>{x}</button>)}
        </div>
        <p className="field-label" id="ex-mu">Muscle groups</p>
        <div className="chips wrap" role="group" aria-labelledby="ex-mu">
          {MUSCLE_GROUPS.map((m) => <button key={m} className="chip" aria-pressed={groups.includes(m)} onClick={() => toggle(m)}>{m}</button>)}
        </div>
        {error && <p role="alert" className="error">{error}</p>}
      </div>
      <div className="sheet-foot">
        <button className="pill" onClick={onCancel}>Back</button>
        <button className="pill primary grow" onClick={save}>Create and add</button>
      </div>
    </>
  )
}
