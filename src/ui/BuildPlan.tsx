import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { buildPlan, type Experience, type Gear, type Goal, type PlanAnswers } from '../domain/planBuilder'
import { applyPlan, undoPlan } from '../db/buildPlan'
import { db } from '../db/schema'
import { Glyph } from './icons'
import { useUndo } from './undo'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function Choice<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; text: string }[]; onChange: (v: T) => void
}) {
  const id = `choice-${label.toLowerCase().replace(/\s+/g, '-')}` // ids with spaces break aria-labelledby
  return (
    <>
      <h2 className="section" id={id}>{label}</h2>
      <div className="chips wrap" role="group" aria-labelledby={id}>
        {options.map((o) => <button key={String(o.value)} className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.text}</button>)}
      </div>
    </>
  )
}

/** A few questions, then routines and a weekly schedule. The preview shows exactly what will be created. */
export function BuildPlan({ onClose }: { onClose: () => void }) {
  const offerUndo = useUndo()
  const [a, setA] = useState<PlanAnswers>({ days: 3, goal: 'general', experience: 'beginner', gear: 'gym' })
  const [busy, setBusy] = useState(false)
  const library = useLiveQuery(() => db.exercises.toArray(), [], [])
  const plan = useMemo(() => buildPlan(a, library, () => crypto.randomUUID()), [a, library])
  const names = new Map(library.map((e) => [e.id, e.name]))

  const create = async () => {
    setBusy(true)
    const applied = await applyPlan(plan)
    offerUndo('Plan created', () => undoPlan(applied))
    onClose()
  }

  return (
    <>
      <button className="back" aria-label="Back to Workouts" onClick={onClose}><Glyph name="back" />Workouts</button>
      <h1>Build my plan</h1>
      <Choice label="Days per week" value={a.days} onChange={(days) => setA({ ...a, days })}
        options={([2, 3, 4, 5, 6] as const).map((d) => ({ value: d, text: String(d) }))} />
      <Choice<Goal> label="Goal" value={a.goal} onChange={(goal) => setA({ ...a, goal })}
        options={[{ value: 'strength', text: 'Get stronger' }, { value: 'muscle', text: 'Build muscle' }, { value: 'general', text: 'Stay fit' }]} />
      <Choice<Experience> label="Experience" value={a.experience} onChange={(experience) => setA({ ...a, experience })}
        options={[{ value: 'beginner', text: 'Beginner' }, { value: 'intermediate', text: 'Intermediate' }]} />
      <Choice<Gear> label="Equipment" value={a.gear} onChange={(gear) => setA({ ...a, gear })}
        options={[{ value: 'gym', text: 'Full gym' }, { value: 'dumbbells', text: 'Dumbbells' }, { value: 'bodyweight', text: 'Bodyweight' }]} />

      <h2 className="section">Your week</h2>
      <ul className="list flat">
        {plan.routines.map((r) => (
          <li key={r.id} className="row static">
            <span className="stack"><span className="t">{r.name}</span><span className="muted s">{r.exercises.map((e) => names.get(e.exerciseId)).join(', ')}</span></span>
            <span className="muted">{DAYS[plan.schedule.indexOf(r.id)].slice(0, 3)}</span>
          </li>
        ))}
      </ul>
      <p className="muted">Creates these routines and replaces your weekly schedule. Your other routines stay.</p>
      <div className="bottom-action"><button className="btn" disabled={busy || library.length === 0} onClick={create}>Create plan</button></div>
    </>
  )
}
