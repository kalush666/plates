import { useState } from 'react'
import { MAX_EXERCISE_NOTE } from '../domain/exerciseEdit'
import { Sheet } from './Sheet'

/** One note for an exercise in this workout ("seat 4, grip narrow"). Saved as you type. */
export function ExerciseNoteSheet({ name, initial, onChange, onClose }: { name: string; initial: string; onChange: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState(initial)
  return (
    <Sheet label={`Note for ${name}`} onClose={onClose} footer={<button className="pill primary grow" onClick={onClose}>Done</button>}>
      <label className="field-label" htmlFor="ex-note">Note</label>
      <textarea
        id="ex-note" className="notes" rows={3} maxLength={MAX_EXERCISE_NOTE} placeholder="Seat 4, grip narrow…" value={note}
        onChange={(e) => {
          // Read the value now: by the time the async save runs, React has reset the input.
          const next = e.target.value
          setNote(next)
          onChange(next)
        }}
      />
    </Sheet>
  )
}
