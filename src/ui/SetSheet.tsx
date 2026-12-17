import { useState } from 'react'
import { setSetNote, setSetType, toggleSetTag, type DraftWorkout } from '../domain/logger'
import { QUICK_TAGS, SET_TYPES, setTypeOf } from '../domain/setTypes'
import { Sheet } from './Sheet'

/** Type, quick tags and a note for one set. Edits go through the same `mutate` as the rest of the workout. */
export function SetSheet({ n, set, mutate, onClose }: {
  n: number; set: DraftWorkout['sets'][number]; mutate: (fn: (d: DraftWorkout) => DraftWorkout) => Promise<unknown>; onClose: () => void
}) {
  const [note, setNote] = useState(set.note ?? '')
  const type = setTypeOf(set)
  return (
    <Sheet label={`Set ${n}`} onClose={onClose} footer={<button className="pill primary grow" onClick={onClose}>Done</button>}>
      <div className="field-label" id="set-type-l">Type</div>
      <div className="chips wrap" role="group" aria-labelledby="set-type-l">
        {SET_TYPES.map((t) => (
          <button key={t.id} className="chip" aria-pressed={type === t.id} onClick={() => void mutate((d) => setSetType(d, set.id, t.id))}>{t.label}</button>
        ))}
      </div>
      <p className="muted s sheet-sub">{SET_TYPES.find((t) => t.id === type)!.hint}</p>
      <div className="field-label" id="set-tag-l">Tags</div>
      <div className="chips wrap" role="group" aria-labelledby="set-tag-l">
        {QUICK_TAGS.map((t) => (
          <button key={t} className="chip" aria-pressed={!!set.tags?.includes(t)} onClick={() => void mutate((d) => toggleSetTag(d, set.id, t))}>{t}</button>
        ))}
      </div>
      <label className="field-label" htmlFor="set-note">Note</label>
      <textarea
        id="set-note" className="notes" rows={2} maxLength={200} placeholder="Left shoulder pinched…" value={note}
        onChange={(e) => {
          // Read the value now: by the time mutate() runs, React has reset the input.
          const next = e.target.value
          setNote(next)
          void mutate((d) => setSetNote(d, set.id, next))
        }}
      />
    </Sheet>
  )
}
