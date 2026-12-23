import { useLiveQuery } from 'dexie-react-hooks'
import { Fragment, useRef, useState } from 'react'
import {
  addSet, adjustRest, patchOpenSets, doneTime, exerciseBlocks, exerciseOrder, groupOfExercise, linkWithNext, restAfterSet, splitBefore, finalize, isDone, removeSet, setRpe, setsFor, startRest, stopRest, toggleDone, updateSet,
  type DraftWorkout,
} from '../domain/logger'
import type { WorkoutSet } from '../domain/types'
import { draftPrDetails, finishWorkout } from '../db/game'
import { describePr, headlinePrs } from '../domain/prText'
import type { PrDetail } from '../domain/pr'
import { clearDraft, getDraft, lastSeed, lastSets, recentSessions, saveDraft } from '../db/repo'
import type { FinishSummary } from '../domain/game'
import type { Exercise } from '../domain/types'
import { DEFAULT_SETTINGS, db, getSettings } from '../db/schema'
import { fmtWeight, toDisplay, toKg, type Unit } from '../domain/units'
import { chime, unlockAudio } from './beep'
import { ExerciseThumb } from './ExerciseThumb'
import { Glyph } from './icons'
import { RestTimer } from './RestTimer'
import { WorkoutClock } from './WorkoutClock'
import { ExercisePicker } from './ExercisePicker'
import { ExerciseHistorySheet } from './ExerciseHistorySheet'
import { SetSheet } from './SetSheet'
import { setNoteText, setTypeLabel, setTypeMark, setTypeOf } from '../domain/setTypes'
import { ExerciseMenu } from './ExerciseMenu'
import { ExerciseNoteSheet } from './ExerciseNote'
import { canMoveExercise, canSwapExercise, exerciseNote, moveExercise, setExerciseNote, swapExercise } from '../domain/exerciseEdit'
import { PlateCalculator } from './PlateCalculator'
import { RestSheet } from './RestSheet'
import { restSecFor } from '../domain/rest'
import { incrementFor, suggestNext, suggestionText } from '../domain/suggest'
import { formatClock } from '../domain/logger'
import { kitFor } from '../domain/plates'
import { MAX_REPS, MAX_WEIGHT, NumField } from './NumField'
import { useUndo } from './undo'
import { useWakeLock } from './wakeLock'

export function WorkoutScreen({ draft, onFinished, onMinimize }: { draft: DraftWorkout; onFinished: (s: FinishSummary) => void; onMinimize: () => void }) {
  const offerUndo = useUndo()
  useWakeLock()
  const swipeY = useRef<number | null>(null)
  const library = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e])), [], new Map<string, Exercise>())
  const prs = useLiveQuery(() => draftPrDetails(draft), [draft], new Map<string, PrDetail[]>())
  const [burst, setBurst] = useState<{ id: string; text: string }>()
  const settings = useLiveQuery(getSettings, [], DEFAULT_SETTINGS)
  const { unit } = settings
  const [plates, setPlates] = useState<number>()
  const [restFor, setRestFor] = useState<string>()
  const [menuFor, setMenuFor] = useState<string>()
  const [menu, setMenu] = useState(false)
  const [toggled, setToggled] = useState<Record<string, boolean>>({})
  const [picking, setPicking] = useState(false)
  const [swapping, setSwapping] = useState<string>()
  const [noteFor, setNoteFor] = useState<string>()
  const [history, setHistory] = useState<string>()
  const [detail, setDetail] = useState<string>()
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
    // The exercise's own rest time wins over the Settings default.
    const exId = (await getDraft())?.sets.find((s) => s.id === setId)?.exerciseId
    const restSec = restSecFor(exId ? await db.exercises.get(exId) : undefined, restDefaultSec)
    await mutate((d) => {
      const stamp = doneTime(d, now)
      const was = d.sets.find((s) => s.id === setId)
      const next = toggleDone(d, setId, stamp)
      return was && !isDone(was) && restAfterSet(next, setId) ? startRest(next, now, restSec) : next
    })
    // A tap that makes the set a record: pulse the row, chime, and announce it.
    const cur = await getDraft()
    const hit = cur && isDone(cur.sets.find((s) => s.id === setId) ?? { completedAt: 0 } as WorkoutSet) ? (await draftPrDetails(cur)).get(setId) : undefined
    if (hit?.length) {
      chime()
      setBurst({ id: setId, text: `New personal record. ${headlinePrs(hit).map((h) => describePr(h, unit)).join('. ')}` })
      window.setTimeout(() => setBurst((b) => (b?.id === setId ? undefined : b)), 2500)
    }
  }

  const pick = async (exerciseId: string) => {
    setPicking(false)
    const seed = await lastSeed(exerciseId)
    await mutate((d) => addSet(d, exerciseId, crypto.randomUUID(), seed))
  }

  const swap = async (newId: string) => {
    const from = swapping
    setSwapping(undefined)
    if (!from) return
    if (exerciseOrder(draft).includes(newId)) return setError(`${library.get(newId)?.name ?? 'That exercise'} is already in this workout.`)
    setError('')
    // Not-done sets start from the new exercise's last session, like a routine start.
    const seeds = await lastSets(newId)
    await mutate((d) => swapExercise(d, from, newId, seeds))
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

  const order = exerciseOrder(draft)
  const noteOf = (id: string) => exerciseNote(draft, id)

  return (
    <div className="app">
      <header
        className="topbar"
        onTouchStart={(e) => { swipeY.current = e.touches[0]?.clientY ?? null }}
        onTouchEnd={(e) => {
          const y = e.changedTouches[0]?.clientY
          if (swipeY.current !== null && y !== undefined && y - swipeY.current > 50) onMinimize()
          swipeY.current = null
        }}
      >
        <button className="icon-btn bare" aria-label="Minimize workout" onClick={onMinimize}><Glyph name="down" /></button>
        {live ? <WorkoutClock startedAt={draft.workout.startedAt} /> : <span className="clock num">Logging</span>}
        <div className="top-actions">
          <button className="icon-btn" aria-label="More" aria-expanded={menu} onClick={() => setMenu(!menu)}><Glyph name="more" /></button>
          <button className="btn small" onClick={finish}>Finish</button>
        </div>
        {menu && <div className="menu" role="menu"><button role="menuitem" className="danger" onClick={() => { setMenu(false); void discard() }}>Discard workout</button></div>}
      </header>
      <main className="screen">
        <h1 className="sr-only">Workout</h1>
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
        {exerciseBlocks(draft).map((block) => {
         const cards = block.exerciseIds.map((exId) => {
          const idx = order.indexOf(exId)
          const ex = library.get(exId)
          const sets = setsFor(draft, exId)
          const allDone = sets.length > 0 && sets.every(isDone)
          const laterOpen = order.slice(idx + 1).some((o) => !setsFor(draft, o).every(isDone))
          // Auto-collapse a finished exercise; inside a superset wait until the whole block is done so the rotation stays in view.
          const blockDone = block.exerciseIds.every((o) => { const x = setsFor(draft, o); return x.length > 0 && x.every(isDone) })
          const collapsed = toggled[exId] ?? (allDone && blockDone && laterOpen)
          const best = [...sets].filter((x) => isDone(x) && !x.isWarmup).sort((p, q) => q.weightKg - p.weightKg)[0]
          const nextId = order[idx + 1]
          const joined = nextId !== undefined && groupOfExercise(draft, exId) !== undefined && groupOfExercise(draft, exId) === groupOfExercise(draft, nextId)
          const nextName = nextId === undefined ? '' : (library.get(nextId)?.name ?? 'next exercise')
          return (
           <Fragment key={exId}>
            <section className="ex-card">
              <div className="ex-head">
                <button className="ex-toggle" aria-expanded={!collapsed} onClick={() => setToggled({ ...toggled, [exId]: !collapsed })}>
                  {ex && <ExerciseThumb exercise={ex} />}
                  <span className="grow">
                    <h2>{ex?.name ?? 'Exercise'}</h2>
                    <span className={`muted ex-sub${collapsed ? ' plain' : ''}`}>{collapsed
                      ? `${sets.filter(isDone).length} ${sets.filter(isDone).length === 1 ? 'set' : 'sets'}${best && best.weightKg > 0 ? ` · ${fmtWeight(best.weightKg, unit)} top` : ''}`
                      : <LastTime exerciseId={exId} muscle={ex?.muscleGroups[0]} unit={unit} target={draft.targets?.[exId]} />}</span>
                  </span>
                  <Glyph name="chevron" className={`chev${collapsed ? '' : ' open'}`} />
                </button>
                <button className="icon-btn more-btn" aria-label={`More for ${ex?.name ?? 'exercise'}`} aria-haspopup="dialog" onClick={() => setMenuFor(exId)}><Glyph name="more" /></button>
              </div>
              {noteOf(exId) && <button className="ex-note" aria-label={`Note for ${ex?.name ?? 'exercise'}: ${noteOf(exId)}. Edit`} onClick={() => setNoteFor(exId)}>{noteOf(exId)}</button>}
              {!collapsed && <ExerciseSets
                exId={exId} kind={ex?.kind} unit={unit} sets={sets} prs={prs}
                onPatch={(id, patch) => mutate((d) => updateSet(d, id, patch))}
                onToggle={toggle} onRemove={remove} onAdd={() => pick(exId)} onDetail={setDetail} showRpe={!!settings.showRpe} burstId={burst?.id}
                suggest={settings.suggestions !== false} onApply={(patch) => mutate((d) => patchOpenSets(d, exId, patch))}
                onRpe={(id, v) => mutate((d) => setRpe(d, id, v))} topReps={draft.targets?.[exId]?.max}
              />}
            </section>
            {!collapsed && nextId !== undefined && (joined
              ? <button className="bridge on" aria-label={`Unlink ${nextName} from ${ex?.name ?? 'exercise'}`} onClick={() => void mutate((d) => splitBefore(d, nextId, crypto.randomUUID()))}><Glyph name="unlink" size={18} /><span>Unlink {nextName}</span></button>
              : <button className="bridge" onClick={() => void mutate((d) => linkWithNext(d, exId, crypto.randomUUID()))}><Glyph name="link" size={18} /><span>Superset with {nextName}</span></button>)}
           </Fragment>
          )
         })
         if (block.exerciseIds.length < 2) return <Fragment key={block.exerciseIds[0]}>{cards}</Fragment>
         const names = block.exerciseIds.map((id) => library.get(id)?.name ?? 'Exercise')
         const kind = block.exerciseIds.length > 2 ? 'Circuit' : 'Superset'
         return (
          <div key={block.groupId} className="ss-block" role="group" aria-label={`${kind}: ${names.join(', ')}`}>
            <p className="ss-label"><Glyph name="link" size={16} />{kind}<span className="muted"> · rest after the last exercise</span></p>
            {cards}
          </div>
         )
        })}
        {error && <p role="alert" className="error">{error}</p>}
      </main>
      {draft.restEndsAt !== undefined && (
        <section aria-label="Rest">
          <RestTimer
            endsAt={draft.restEndsAt}
            onAdjust={(sec) => mutate((d) => adjustRest(d, sec))}
            onSkip={() => mutate(stopRest)}
          />
        </section>
      )}
      <footer className="actions">
        <button className="btn wide" onClick={() => setPicking(true)}><Glyph name="plus" size={18} />Add exercise</button>
      </footer>
      <div className="sr-only" aria-live="polite">{burst?.text}</div>
      {history && <ExerciseHistorySheet exerciseId={history} onClose={() => setHistory(undefined)} />}
      {menuFor && (() => {
        const ex = library.get(menuFor)
        return <ExerciseMenu
          name={ex?.name ?? 'Exercise'} restText={`${formatClock(restSecFor(ex, settings.restDefaultSec))}${ex?.restSec ? '' : ' (default)'}`}
          showPlates={ex?.equipment === 'barbell'} noteText={noteOf(menuFor)} grouped={groupOfExercise(draft, menuFor) !== undefined}
          canUp={canMoveExercise(draft, menuFor, 'up')} canDown={canMoveExercise(draft, menuFor, 'down')} canSwap={canSwapExercise(draft, menuFor)}
          onUp={() => void mutate((d) => moveExercise(d, menuFor, 'up'))} onDown={() => void mutate((d) => moveExercise(d, menuFor, 'down'))}
          onSwap={() => { setMenuFor(undefined); setSwapping(menuFor) }} onNote={() => { setMenuFor(undefined); setNoteFor(menuFor) }}
          onHistory={() => { setMenuFor(undefined); setHistory(menuFor) }}
          onRest={() => { setMenuFor(undefined); setRestFor(menuFor) }}
          onPlates={() => { const sets = setsFor(draft, menuFor); setMenuFor(undefined); setPlates(toDisplay((sets.find((x) => !isDone(x)) ?? sets.at(-1))?.weightKg ?? 0, unit)) }}
          onClose={() => setMenuFor(undefined)}
        />
      })()}
      {restFor && <RestSheet exerciseId={restFor} name={library.get(restFor)?.name ?? 'this exercise'} restSec={library.get(restFor)?.restSec} defaultSec={settings.restDefaultSec} onClose={() => setRestFor(undefined)} />}
      {plates !== undefined && <PlateCalculator unit={unit} kit={kitFor(settings.plateKit, unit)} initial={plates} onClose={() => setPlates(undefined)} />}
      {detail && draft.sets.some((s) => s.id === detail) && (
        <SetSheet n={setsFor(draft, draft.sets.find((s) => s.id === detail)!.exerciseId).findIndex((s) => s.id === detail) + 1} set={draft.sets.find((s) => s.id === detail)!} mutate={mutate} onClose={() => setDetail(undefined)} />
      )}
      {picking && <ExercisePicker onPick={pick} onClose={() => setPicking(false)} />}
      {swapping && <ExercisePicker title="Swap exercise" initialMuscle={library.get(swapping)?.muscleGroups[0]} onPick={swap} onClose={() => setSwapping(undefined)} />}
      {noteFor && <ExerciseNoteSheet name={library.get(noteFor)?.name ?? 'exercise'} initial={noteOf(noteFor)} onChange={(t) => void mutate((d) => setExerciseNote(d, noteFor, t))} onClose={() => setNoteFor(undefined)} />}
    </div>
  )
}

/** "Chest · 8-12 reps · last 45 kg × 12": main muscle, the routine's rep target and the last session. */
function LastTime({ exerciseId, muscle, unit, target }: { exerciseId: string; muscle?: string; unit: Unit; target?: { min?: number; max: number } }) {
  const seed = useLiveQuery(() => lastSeed(exerciseId), [exerciseId])
  const reps = target ? ` · ${target.min ? `${target.min}-${target.max}` : target.max} reps` : ''
  return <>{muscle}{reps}{seed ? ` · last ${fmtWeight(seed.weightKg, unit)} × ${seed.reps}` : ''}</>
}

const RPE_VALUES = [6, 7, 8, 9, 10]

type Patch = Partial<Pick<WorkoutSet, 'weightKg' | 'reps'>>

/** Set rows for one exercise: Previous (tap to copy), typed weight and reps, and the check. */
function ExerciseSets({ exId, kind, unit, topReps, sets, prs, burstId, showRpe, suggest, onApply, onRpe, onPatch, onToggle, onRemove, onAdd, onDetail }: {
  exId: string; kind?: Exercise['kind']; unit: Unit; topReps?: number; sets: WorkoutSet[]; prs: Map<string, PrDetail[]>; burstId?: string; showRpe: boolean; suggest: boolean; onApply: (patch: Patch) => void; onRpe: (id: string, rpe: number | undefined) => void
  onPatch: (id: string, patch: Patch) => void; onToggle: (id: string) => void; onRemove: (id: string) => void; onAdd: () => void; onDetail: (id: string) => void
}) {
  const prev = useLiveQuery(() => lastSets(exId), [exId], [])
  const sessions = useLiveQuery(() => recentSessions(exId), [exId], [])
  const hint = suggest ? suggestNext(sessions, { kind: kind ?? 'weighted', incrementKg: incrementFor(unit), ...(topReps ? { topReps } : {}) }) : undefined
  const open = sets.find((x) => !isDone(x))
  // Offer it only while there is a set to change and it would change something.
  const showHint = hint && open && (open.weightKg !== hint.weightKg || (hint.kind === 'reps' && open.reps !== hint.reps))
  // RPE chips show for the set just finished (or one reopened from its RPE line), never under every set.
  const [rpeOpen, setRpeOpen] = useState<string>()
  const slot = new Map<string, number>()
  sets.filter((x) => !x.isWarmup).forEach((x, n) => slot.set(x.id, n))
  return (
    <>
      {hint && showHint && (
        <button className="suggest" onClick={() => onApply(hint.kind === 'reps' ? { weightKg: hint.weightKg, reps: hint.reps } : { weightKg: hint.weightKg })}>
          <Glyph name={hint.kind === 'deload' ? 'down' : 'up'} size={18} />
          <span className="t">{suggestionText(hint, unit)}</span><span className="muted s">{hint.reason}</span>
        </button>
      )}
      <div className="set-head" aria-hidden="true"><span>Set</span><span>Prev</span><span>{unit}</span><span>Reps</span><span /><span /></div>
      {sets.map((s, i) => {
        const p = prev[slot.get(s.id) ?? -1]
        const type = setTypeOf(s)
        const noteText = setNoteText(s)
        return (
          <div key={s.id} className={`set-row${isDone(s) ? ' done' : ''}${prs.has(s.id) ? ' has-pr' : ''}${burstId === s.id ? ' pr-burst' : ''}`}>
            <button
              className={`set-no num${type !== 'normal' ? ' marked' : ''}`}
              aria-label={`Set ${i + 1}${type !== 'normal' ? `, ${setTypeLabel(type).toLowerCase()}` : ''}. Type, tags and note`}
              aria-haspopup="dialog" onClick={() => onDetail(s.id)}
            >{setTypeMark(type) || i + 1}</button>
            <button className="prev muted" disabled={!p} aria-label={p ? `Copy previous: ${toDisplay(p.weightKg, unit)}×${p.reps} ${unit}` : 'No previous'} onClick={() => p && onPatch(s.id, { weightKg: p.weightKg, reps: p.reps })}>
              {p ? `${toDisplay(p.weightKg, unit)}×${p.reps}` : '–'}
            </button>
            <NumField value={toDisplay(s.weightKg, unit)} label={`Set ${i + 1} weight (${unit})`} decimal max={toDisplay(MAX_WEIGHT, unit)} blankZero={(kind ?? 'weighted') === 'weighted'} placeholder={unit} onCommit={(n) => onPatch(s.id, { weightKg: toKg(n, unit) })} />
            <NumField value={s.reps} label={`Set ${i + 1} reps`} max={MAX_REPS} onCommit={(n) => onPatch(s.id, { reps: n })} />
            <button className="done-btn" aria-label={isDone(s) ? 'Set done, tap to undo' : 'Done'} aria-pressed={isDone(s)} onClick={() => { if (showRpe && !isDone(s) && !s.isWarmup) setRpeOpen(s.id); else if (rpeOpen === s.id) setRpeOpen(undefined); onToggle(s.id) }}>
              <Glyph name="check" />
            </button>
            <button className="x" aria-label={`Remove set ${i + 1}`} onClick={() => onRemove(s.id)}><Glyph name="x" /></button>
            {prs.has(s.id) && <span className="pr-note">{headlinePrs(prs.get(s.id)!).map((h) => describePr(h, unit)).join(' · ')}</span>}
            {noteText && <button className="set-note" aria-label={`Set ${i + 1} note: ${noteText}. Edit`} onClick={() => onDetail(s.id)}>{noteText}</button>}
            {showRpe && !s.isWarmup && isDone(s) && (rpeOpen === s.id ? (
              <span className="rpe-row" role="group" aria-label={`Set ${i + 1} effort (RPE)`}>
                <span className="rpe-label" aria-hidden="true">RPE</span>
                {RPE_VALUES.map((v) => (
                  <button key={v} className="rpe-chip num" aria-pressed={s.rpe === v} aria-label={`RPE ${v}`} onClick={() => { onRpe(s.id, s.rpe === v ? undefined : v); setRpeOpen(undefined) }}>{v}</button>
                ))}
              </span>
            ) : s.rpe !== undefined && (
              <button className="rpe-val" aria-label={`Set ${i + 1} effort RPE ${s.rpe}. Change`} onClick={() => setRpeOpen(s.id)}>RPE {s.rpe}</button>
            ))}
          </div>
        )
      })}
      <button className="btn tonal wide" onClick={onAdd}><Glyph name="plus" size={18} />Add set</button>
    </>
  )
}
