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
      <button className="promo" onClick={() => setPlanning(true)}>
        <Icon name="calendar" size={28} />
        <span className="stack grow"><span className="t">Build my plan</span><span className="muted s">A few questions give you routines and a weekly schedule.</span></span>
        <Glyph name="chevron" className="trail" />
      </button>
      <h2 className="section">Routines</h2>
      {routines.length === 0 && (
        <div className="empty-state">
          <Icon name="workouts" size={32} />
          <p className="num">No routines yet</p>
          <p className="muted">Create one, like Push day, and start it in a tap with weights from your last session.</p>
        </div>
      )}
      <ul className="list flat">
        {routines.map((r) => {
          const muscles = routineMuscles(r, exercises)
          return (
            <li key={r.id}>
              <div className="item">
                <button className="item-btn" onClick={() => setEditing(r.id)}>
                  <Icon name="workouts" size={24} />
                  <span className="stack"><span className="t">{r.name}</span>
                    <span className="muted s">{r.exercises.length} {r.exercises.length === 1 ? 'exercise' : 'exercises'}{muscles.length > 0 && ` · ${muscles.slice(0, 3).join(', ')}`}</span></span>
                </button>
                <button className="pill primary" disabled={r.exercises.length === 0} aria-label={`Start ${r.name}`} onClick={() => void startRoutine(r.id)}>Start</button>
                <button className="icon-btn bare" aria-label={`More actions for ${r.name}`} aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? undefined : r.id)}><Glyph name="more" /></button>
              </div>
              {menu === r.id && (
                <div className="menu inline" role="menu">
                  <button className="pill" role="menuitem" onClick={() => { setMenu(undefined); setEditing(r.id) }}>Edit</button>
                  <button className="pill" role="menuitem" onClick={() => { setMenu(undefined); void duplicateRoutine(r.id) }}>Copy</button>
                  <button className="pill danger" role="menuitem" onClick={() => { setMenu(undefined); void remove(r.id) }}>Delete</button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {routines.length > 0 && <ScheduleEditor />}
      <div className="bottom-action"><button className="btn" onClick={create}>Create routine</button></div>
    </>
  )
}
