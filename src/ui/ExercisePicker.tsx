import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/schema'

export function ExercisePicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const all = useLiveQuery(() => db.exercises.orderBy('name').toArray(), [], [])
  const shown = all.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet tall" role="dialog" aria-label="Add exercise" onClick={(e) => e.stopPropagation()}>
        <input className="search" type="search" placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="list">
          {shown.map((e) => (
            <li key={e.id}><button className="row" onClick={() => onPick(e.id)}>{e.name}</button></li>
          ))}
        </ul>
      </div>
    </div>
  )
}
