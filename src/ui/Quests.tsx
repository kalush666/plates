import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { MEDALS, medalDates } from '../domain/quests'
import { addDays, dayKey } from '../domain/streak'
import { loadQuests, syncMedals } from '../db/quests'
import { db } from '../db/schema'
import { Glyph, Icon } from './icons'

/** Same short date as the rest of the app ("Thu, Dec 17"). */
const shortDate = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const day = (k: string) => new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/** You > Quests and medals: this week's three quests, then the permanent medals. */
export function Quests() {
  const [today] = useState(() => dayKey(Date.now()))
  const report = useLiveQuery(async () => { await Promise.all([db.workouts.count(), db.sets.count(), db.settings.count()]); return loadQuests() }, [])
  // Record medals that are already earned, so the Finish screen only celebrates new ones.
  useEffect(() => { void syncMedals() }, [report?.stats.questsDone])
  if (!report) return null
  const { current, stats } = report
  // Earned dates come from the log (the week a medal was first reached), not from when the screen first saw it.
  const earned = medalDates(report.weeks, today)
  return (
    <>
      <h2 className="section first">This week <span className="muted s">{day(current.start)} to {day(addDays(current.start, 6))}</span></h2>
      <ul className="list flat">
        {current.quests.map((q) => (
          <li key={q.id}><div className={`row static quest${q.done ? ' got' : ''}`}>
            <Icon name="quest" size={24} />
            <span className="stack grow">
              <span className="t">{q.title}</span>
              <span className="bar" aria-hidden="true"><span style={{ width: `${Math.round((q.progress / q.target) * 100)}%` }} /></span>
            </span>
            {q.done
              ? <span className="muted lock"><Glyph name="check" size={16} /><span>Done</span></span>
              : <span className="muted num-s">{q.progress} / {q.target}</span>}
          </div></li>
        ))}
      </ul>
      <p className="muted s">New quests every Sunday. {stats.questsDone} {stats.questsDone === 1 ? 'quest' : 'quests'} completed, {stats.perfectWeeks} perfect {stats.perfectWeeks === 1 ? 'week' : 'weeks'}. Quests give no XP.</p>
      <h2 className="section">Medals</h2>
      <ul className="list flat">
        {MEDALS.map((m) => {
          const got = m.test(stats)
          const at = earned.get(m.id)
          return (
            <li key={m.id} className={`row static ach${got ? ' got' : ''}`}>
              <Icon name="medal" size={24} />
              <span className="stack grow"><span className="t">{m.name}</span><span className="muted s">{m.description}</span></span>
              {got ? <span className="muted">{at ? shortDate(at) : ''}</span> : <span className="muted lock"><Glyph name="lock" size={16} /><span>Locked</span></span>}
            </li>
          )
        })}
      </ul>
    </>
  )
}
