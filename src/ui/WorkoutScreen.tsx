import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import {
  addSet, adjustRest, doneTime, exerciseOrder, finalize, isDone, removeSet, setsFor, startRest, stopRest, toggleDone, updateSet,
  type DraftWorkout,
} from '../domain/logger'
import { draftPrs, finishWorkout } from '../db/game'
import { clearDraft, getDraft, lastSeed, saveDraft } from '../db/repo'
import type { FinishSummary } from '../domain/game'
import type { Exercise } from '../domain/types'
import { db, getSettings } from '../db/schema'
import { unlockAudio } from './beep'
import { ExerciseThumb } from './ExerciseThumb'
import { RestTimer } from './RestTimer'
import { WorkoutClock } from './WorkoutClock'
import { ExercisePicker } from './ExercisePicker'
import { Stepper, type Field } from './Stepper'
import { useUndo } from './undo'
import { useWakeLock } from './wakeLock'

export function WorkoutScreen({ draft, onFinished }: { draft: DraftWorkout; onFinished: (s: FinishSummary) => void }) {
  const offerUndo = useUndo()
  useWakeLock()
  const library = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), [], new Map<string, Exercise>())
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
      <header className="topbar">
        {live ? <WorkoutClock startedAt={draft.workout.startedAt} /> : <span className="clock num">Logging</span>}
        <button className="btn small" onClick={finish}>Finish</button>
      </header>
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
        <textarea
          className="notes" aria-label="Workout notes" placeholder="Add notes…" rows={1} value={notes}
          onChange={(e) => {
            const next = e.target.value
            setNotes(next)
            void mutate((d) => ({ ...d, workout: { ...d.workout, notes: next } }))
          }}
        />
        {exerciseOrder(draft).length === 0 && (
          <div className="empty-state">
            <p className="num">Ready when you are</p>
            <p className="muted">Add your first exercise to start logging sets.</p>
          </div>
        )}
        {exerciseOrder(draft).map((exId) => {
          const ex = library.get(exId)
          return (
            <section key={exId} className="ex-card">
              <header className="ex-head">
                {ex && <ExerciseThumb exercise={ex} />}
                <div className="grow">
                  <h2>{ex?.name ?? 'Exercise'}</h2>
                  <p className="muted"><LastTime exerciseId={exId} muscle={ex?.muscleGroups[0]} /></p>
                </div>
              </header>
              <div className="set-head" aria-hidden="true"><span>Set</span><span>Weight</span><span>Reps</span><span /><span /></div>
              {setsFor(draft, exId).map((s, i) => (
                <div key={s.id} className={`set-row${isDone(s) ? ' done' : ''}`}>
                  <button
                    className="set-no num" aria-pressed={s.isWarmup}
                    aria-label={`Set ${i + 1}${s.isWarmup ? ', warm-up' : ''}. Tap to toggle warm-up`}
                    onClick={() => mutate((d) => updateSet(d, s.id, { isWarmup: !s.isWarmup }))}
                  >{s.isWarmup ? 'W' : i + 1}</button>
                  <button className="cell num" onClick={() => setEditing({ setId: s.id, field: 'weightKg' })}>{s.weightKg}<small> kg</small>{prs.has(s.id) && <b className="pr" aria-label="Personal record"> PR</b>}</button>
                  <button className="cell num" onClick={() => setEditing({ setId: s.id, field: 'reps' })}>{s.reps}<small> reps</small></button>
                  <button className="done-btn" aria-label={isDone(s) ? 'Set done, tap to undo' : 'Done'} aria-pressed={isDone(s)} onClick={() => toggle(s.id)}>
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                  <button className="x" aria-label={`Remove set ${i + 1}`} onClick={() => remove(s.id)}>×</button>
                </div>
              ))}
              <button className="btn tonal wide" onClick={() => pick(exId)}>+ Add set</button>
            </section>
          )
        })}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="btn tonal danger wide" onClick={discard}>Discard workout</button>
      </main>
      {draft.restEndsAt !== undefined && (
        <RestTimer
          endsAt={draft.restEndsAt}
          onAdjust={(sec) => mutate((d) => adjustRest(d, sec))}
          onSkip={() => mutate(stopRest)}
        />
      )}
      <footer className="actions">
        <button className="btn wide" onClick={() => setPicking(true)}>+ Add exercise</button>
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

/** "Last time: 60 kg x 8", or the main muscle when there is no history yet. */
function LastTime({ exerciseId, muscle }: { exerciseId: string; muscle?: string }) {
  const seed = useLiveQuery(() => lastSeed(exerciseId), [exerciseId])
  return <>{muscle}{seed ? ` · last ${seed.weightKg} kg × ${seed.reps}` : ''}</>
}
