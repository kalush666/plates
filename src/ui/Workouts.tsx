import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { routineMuscles } from '../domain/routines'
import { db } from '../db/schema'
import { deleteRoutine, duplicateRoutine, listRoutines, saveRoutine, startRoutine } from '../db/routines'
import { newRoutine } from '../domain/routines'
import { Glyph, Icon } from './icons'
import { BuildPlan } from './BuildPlan'
import { RoutineEditor } from './RoutineEditor'
import { ScheduleEditor } from './ScheduleEditor'
import { useUndo } from './undo'

export function Workouts() {
  const offerUndo = useUndo()
  const [editing, setEditing] = useState<string>()
  const [planning, setPlanning] = useState(false)
  const [menu, setMenu] = useState<string>()
  const routines = useLiveQuery(listRoutines, [], [])
  const exercises = useLiveQuery(() => db.exercises.toArray(), [], [])

  if (planning) return <BuildPlan onClose={() => setPlanning(false)} />
  if (editing) return <RoutineEditor id={editing} onClose={() => setEditing(undefined)} />

  const create = async () => { const r = newRoutine(crypto.randomUUID()); await saveRoutine(r); setEditing(r.id) }
  const remove = async (id: string) => {
    const r = await db.templates.get(id)
    await deleteRoutine(id)
    if (r) offerUndo('Routine deleted', () => saveRoutine(r))
  }

  return (
    <>
      <h1>Workouts</h1>
      <section className="card card-blue" aria-label="Build my plan">
        <Icon name="calendar" size={32} />
        <div>
          <h2>Build my plan</h2>
          <p>Answer a few questions and get routines and a weekly schedule.</p>
          <button className="btn small" onClick={() => setPlanning(true)}>Build my plan</button>
        </div>
      </section>
      {routines.length === 0 && (
        <section className="card card-yellow" aria-label="Routines">
          <Icon name="workouts" size={32} />
          <h2>Create your routines</h2>
          <p>Reusable workouts like Push day. Start one in a tap, with weights from your last session.</p>
        </section>
      )}
      <ul className="list">
        {routines.map((r) => {
          const muscles = routineMuscles(r, exercises)
          return (
            <li key={r.id} className="card routine">
              <Icon name="workouts" size={28} />
              <div className="grow">
                <strong>{r.name}</strong>
                <p className="muted">{r.exercises.length} {r.exercises.length === 1 ? 'exercise' : 'exercises'}{muscles.length > 0 && ` · ${muscles.slice(0, 3).join(', ')}`}</p>
                <div className="card-actions">
                  <button className="btn small" disabled={r.exercises.length === 0} onClick={() => void startRoutine(r.id)}>Start</button>
                  <button className="link" onClick={() => setEditing(r.id)}>Edit</button>
                  <button className="icon-btn" aria-label={`More actions for ${r.name}`} aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? undefined : r.id)}><Glyph name="more" /></button>
                </div>
                {menu === r.id && (
                  <div className="menu inline" role="menu">
                    <button role="menuitem" onClick={() => { setMenu(undefined); void duplicateRoutine(r.id) }}>Copy</button>
                    <button role="menuitem" className="danger" onClick={() => { setMenu(undefined); void remove(r.id) }}>Delete</button>
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {routines.length > 0 && <ScheduleEditor />}
      <div className="bottom-action"><button className="btn" onClick={create}>Create routine</button></div>
    </>
  )
}
