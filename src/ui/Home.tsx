import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { startDraft } from '../domain/logger'
import { dayKey } from '../domain/streak'
import { loadGame } from '../db/game'
import { beginDraft } from '../db/repo'
import { db } from '../db/schema'
import { RecentWorkouts } from './RecentWorkouts'
import { DayCard } from './DayCard'
import { LevelBadge } from './LevelBadge'
import { Notices } from './Notices'
import { WeekStrip } from './WeekStrip'

export function Home() {
  const [today] = useState(() => dayKey(Date.now()))
  const [selected, setSelected] = useState(today)
  const game = useLiveQuery(async () => { await Promise.all([db.workouts.count(), db.restDays.count()]); return loadGame() }, [])
  const left = game?.streak.remainingThisWeek ?? 0
  const [fromFriday] = useState(() => [5, 6, 0].includes(new Date().getDay()))
  const [cardStarts, setCardStarts] = useState(false)
  const startEmpty = () => beginDraft(startDraft(crypto.randomUUID(), 'Workout', Date.now()))
  return (
    <>
      <h1 className="sr-only">Home</h1>
      {game && <LevelBadge game={game} />}
      {fromFriday && left > 0 && <p className="left"><span className="num">{left}</span> <span className="muted">to go this week</span></p>}
      <WeekStrip today={today} selected={selected} onSelect={setSelected} />
      <DayCard date={selected} today={today} onStartCard={setCardStarts} />
      <RecentWorkouts onSelect={setSelected} />
      <Notices />
      {!cardStarts && <div className="bottom-action"><button className="btn" onClick={startEmpty}>Start workout</button></div>}
    </>
  )
}
