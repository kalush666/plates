import { useState } from 'react'
import { importPlan, undoImportPlan } from '../db/importPlan'
import type { ResolvedPlan } from '../domain/planFile'
import { formatClock } from '../domain/logger'
import { Sheet } from './Sheet'
import { useUndo } from './undo'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Preview of a plan file (weekly schedule and routines) with one Import button. Nothing is saved until it is tapped. */
export function PlanImport({ plan, names, onClose }: { plan: ResolvedPlan; names: Map<string, string>; onClose: () => void }) {
  const offerUndo = useUndo()
  const [busy, setBusy] = useState(false)
  const routineName = new Map(plan.routines.map((r) => [r.id, r.name]))
  const restOf = new Map(plan.restUpdates.map((u) => [u.exerciseId, u.restSec]))

  const run = async () => {
    setBusy(true)
    const done = await importPlan(plan)
    offerUndo(done.routineIds.length ? 'Plan imported' : 'Plan already imported; schedule set', () => undoImportPlan(done))
    onClose()
  }
  const n = plan.routines.length
  return (
    <Sheet label="Import plan" bare onClose={onClose} footer={
      <>
        <button className="pill grow" onClick={onClose}>Cancel</button>
        <button className="pill primary grow" disabled={busy} onClick={() => void run()}>Import {n} {n === 1 ? 'routine' : 'routines'}</button>
      </>
    }>
      <div className="sheet-body" tabIndex={0} role="region" aria-label="Plan preview">
      <p className="muted">
        {n} {n === 1 ? 'routine' : 'routines'}{plan.newExercises.length > 0 && `, ${plan.newExercises.length} new ${plan.newExercises.length === 1 ? 'exercise' : 'exercises'}`}.
        Replaces your weekly schedule. Your other routines and all workouts stay.
      </p>
      <h3 className="section">Weekly schedule</h3>
      <ul className="list flat" aria-label="Weekly schedule">
        {plan.schedule.map((id, d) => (
          <li key={DAYS[d]} className="row static">
            <span className="t">{DAYS[d]}</span>
            <span className="muted">{id ? routineName.get(id) : 'Rest'}</span>
          </li>
        ))}
      </ul>
      <h3 className="section">Routines</h3>
      <ul className="list flat" aria-label="Routines">
        {plan.routines.map((r) => (
          <li key={r.id} className="row static">
            <span className="stack">
              <span className="t">{r.name}</span>
              {r.exercises.map((e) => (
                <span key={e.exerciseId} className="muted s">
                  {names.get(e.exerciseId)} · {e.targetSets} × {e.repsMin && e.repsMin !== e.targetReps ? `${e.repsMin}-${e.targetReps}` : e.targetReps}
                  {restOf.has(e.exerciseId) && ` · rest ${formatClock(restOf.get(e.exerciseId)!)}`}
                  {e.groupId && ' · superset'}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      </div>
    </Sheet>
  )
}
