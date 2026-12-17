import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import {
  addSet, adjustRest, doneTime, exerciseOrder, finalize, isDone, removeSet, setsFor, startRest, stopRest, toggleDone, updateSet,
  type DraftWorkout,
} from '../domain/logger'
import { draftPrs, finishWorkout } from '../db/game'
import { clearDraft, getDraft, lastSeed, saveDraft } from '../db/repo'
import type { FinishSummary } from '../domain/game'
import { db, getSettings } from '../db/schema'
import { unlockAudio } from './beep'
import { RestTimer } from './RestTimer'
import { WorkoutClock } from './WorkoutClock'
import { ExercisePicker } from './ExercisePicker'
import { Stepper, type Field } from './Stepper'
import { useUndo } from './undo'
import { useWakeLock } from './wakeLock'

export function WorkoutScreen({ draft, onFinished }: { draft: DraftWorkout; onFinished: (s: FinishSummary) => void }) {
  const offerUndo = useUndo()
  useWakeLock()
  const names = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e.name])), [], new Map<string, string>())
  const prs = useLiveQuery(() => draftPrs(draft), [draft], new Map())
  const [editing, setEditing] = useState<{ setId: string; field: Field } | null>(null)
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState(draft.workout.name)
  const [notes, setNotes] = useState(draft.workout.notes)
  // A workout logged for an earlier day has no running clock.
  const [live] = useState(() => new Date(draft.workout.startedAt).toDateString() === new Date().toDateString())

  // Always read the latest draft from the DB so quick taps never overwrite each other with stale state.
  // One read-write transaction per edit, so two quick edits queue instead of overwriting each other.
  const mutate = (fn: (d: DraftWorkout) => DraftWorkout) =>
    db.transaction('rw', db.draft, async () => {
      const cur = await getDraft()
      if (cur) await saveDraft(fn(cur))
    })

  // Done starts the rest timer; tapping Done again to undo a set leaves a running timer alone.
  const toggle = async (setId: string) => {
    unlockAudio()
    const { restDefaultSec } = await getSettings()
    const now = Date.now()
    await mutate((d) => {
      const stamp = doneTime(d, now)
      const was = d.sets.find((s) => s.id === setId)
      const next = toggleDone(d, setId, stamp)
      return was && !isDone(was) ? startRest(next, now, restDefaultSec) : next
    })
  }

  const pick = async (exerciseId: string) => {
    setPicking(false)
    const seed = await lastSeed(exerciseId)
    await mutate((d) => addSet(d, exerciseId, crypto.randomUUID(), seed))
  }

  const finish = async () => {
    const now = Date.now()
    const f = finalize(draft, doneTime(draft, now))
    if (!f) return setError('Mark at least one set as done to finish.')
    onFinished(await finishWorkout(f, db, now))
  }

  const discard = async () => {
    const snapshot = draft
    await clearDraft()
    offerUndo('Workout discarded', () => saveDraft(snapshot))
  }

  const remove = async (setId: string) => {
    const snapshot = draft
    await mutate((d) => removeSet(d, setId))
    offerUndo('Set removed', () => saveDraft(snapshot))
  }

  const editingSet = editing && draft.sets.find((s) => s.id === editing.setId)

  return (
    <div className="app">
      <main className="screen">
        <input
          className="title-input h1" aria-label="Workout name" value={name}
          onChange={(e) => {
            // Read the value now: by the time mutate() runs, React has reset the input.
            const next = e.target.value
            setName(next)
            void mutate((d) => ({ ...d, workout: { ...d.workout, name: next } }))
          }}
        />
        {live && <WorkoutClock startedAt={draft.workout.startedAt} />}
        <textarea
          className="notes" aria-label="Workout notes" placeholder="Your workout notes…" rows={2} value={notes}
          onChange={(e) => {
            const next = e.target.value
            setNotes(next)
            void mutate((d) => ({ ...d, workout: { ...d.workout, notes: next } }))
          }}
        />
        {exerciseOrder(draft).map((exId) => (
          <section key={exId} className="exercise">
            <h2>{names.get(exId) ?? 'Exercise'}</h2>
            {setsFor(draft, exId).map((s, i) => (
              <div key={s.id} className={`set-row${isDone(s) ? ' done' : ''}`}>
                <button
                  className="set-no num" aria-pressed={s.isWarmup}
                  aria-label={`Set ${i + 1}${s.isWarmup ? ', warm-up' : ''}. Tap to toggle warm-up`}
                  onClick={() => mutate((d) => updateSet(d, s.id, { isWarmup: !s.isWarmup }))}
                >{s.isWarmup ? 'W' : i + 1}</button>
                <button className="num val" onClick={() => setEditing({ setId: s.id, field: 'weightKg' })}>{s.weightKg}<small> kg</small>{prs.has(s.id) && <b className="pr" aria-label="Personal record"> PR</b>}</button>
                <button className="num val" onClick={() => setEditing({ setId: s.id, field: 'reps' })}>{s.reps}<small> reps</small></button>
                <button className="done-btn" aria-pressed={isDone(s)} onClick={() => toggle(s.id)}>{isDone(s) ? '✓' : 'Done'}</button>
                <button className="x" aria-label={`Remove set ${i + 1}`} onClick={() => remove(s.id)}>×</button>
              </div>
            ))}
            <button className="link" onClick={() => pick(exId)}>Add set</button>
          </section>
        ))}
        {error && <p role="alert" className="error">{error}</p>}
      </main>
      {draft.restEndsAt !== undefined && (
        <RestTimer
          endsAt={draft.restEndsAt}
          onAdjust={(sec) => mutate((d) => adjustRest(d, sec))}
          onSkip={() => mutate(stopRest)}
        />
      )}
      <footer className="actions">
        <button className="btn secondary" onClick={() => setPicking(true)}>Add exercise</button>
        <button className="btn" onClick={finish}>Finish</button>
        <button className="link" onClick={discard}>Discard</button>
      </footer>
      {picking && <ExercisePicker onPick={pick} onClose={() => setPicking(false)} />}
      {editing && editingSet && (
        <Stepper
          field={editing.field} value={editingSet[editing.field]} onClose={() => setEditing(null)}
          onChange={(v) => mutate((d) => updateSet(d, editing.setId, { [editing.field]: v }))}
        />
      )}
    </div>
  )
}
