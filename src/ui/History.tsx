import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/schema'
import { deleteWorkout, restoreWorkout } from '../db/repo'
import { useUndo } from './undo'

export function History() {
  const offerUndo = useUndo()
  const rows = useLiveQuery(async () => {
    const [ws, counts] = await Promise.all([
      db.workouts.orderBy('startedAt').reverse().toArray(),
      db.sets.toArray().then((ss) => ss.reduce((m, s) => m.set(s.workoutId, (m.get(s.workoutId) ?? 0) + 1), new Map<string, number>())),
    ])
    return ws.map((w) => ({ w, sets: counts.get(w.id) ?? 0 }))
  }, [], [])
  const remove = async (id: string) => {
    const removed = await deleteWorkout(id)
    if (removed) offerUndo('Workout deleted', () => restoreWorkout(removed))
  }
  return (
    <>
      <h2 className="section">History</h2>
      {rows.length === 0 && <p className="muted">No workouts yet.</p>}
      <ul className="list">
        {rows.map(({ w, sets }) => (
          <li key={w.id} className="row static">
            <span>
              {w.name}<br />
              <span className="muted">{new Date(w.startedAt).toLocaleDateString()} · {sets} sets</span>
            </span>
            <button className="link" onClick={() => remove(w.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  )
}
