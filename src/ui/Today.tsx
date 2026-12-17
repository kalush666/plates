import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { draftFromSets, startDraft } from '../domain/logger'
import { loadGame } from '../db/game'
import { db } from '../db/schema'
import { recentWorkouts, saveDraft } from '../db/repo'
import { Notices } from './Notices'

export function Today() {
  const recent = useLiveQuery(() => recentWorkouts(3), [], [])
  // Re-derived whenever workouts change.
  const game = useLiveQuery(async () => { await db.workouts.count(); return loadGame() }, [])
  const left = game?.streak.remainingThisWeek ?? 0
  const [fromFriday] = useState(() => [5, 6, 0].includes(new Date().getDay()))
  const startEmpty = () => saveDraft(startDraft(crypto.randomUUID(), 'Workout', Date.now()))
  const repeat = async (id: string, name: string) => {
    const past = await db.sets.where('workoutId').equals(id).toArray()
    await saveDraft(draftFromSets(crypto.randomUUID(), name, Date.now(), past, () => crypto.randomUUID()))
  }
  return (
    <>
      <h2 className="section first">Today</h2>
      <Notices />
      {fromFriday && left > 0 && <p className="left"><span className="num">{left}</span> <span className="muted">to go this week</span></p>}
      {recent.length > 0 && <h2 className="section">Repeat a recent workout</h2>}
      <ul className="list">
        {recent.map((w) => (
          <li key={w.id}>
            <button className="row" onClick={() => repeat(w.id, w.name)}>
              <span>{w.name}</span>
              <span className="muted">{new Date(w.startedAt).toLocaleDateString()}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="bottom-action"><button className="btn" onClick={startEmpty}>Start workout</button></div>
    </>
  )
}
