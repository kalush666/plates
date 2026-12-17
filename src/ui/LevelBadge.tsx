import { useLiveQuery } from 'dexie-react-hooks'
import { loadGame } from '../db/game'
import { db } from '../db/schema'
import { Barbell } from './Barbell'

/** Round level badge with the barbell level bar, shown at the top of Home. */
export function LevelBadge() {
  const game = useLiveQuery(async () => { await db.workouts.count(); return loadGame() }, [])
  if (!game) return null
  const { level } = game
  return (
    <div className="badge-row">
      <div className="badge" role="img" aria-label={`Level ${level.level}`}><span className="num">{level.level}</span></div>
      <div className="badge-bar">
        <span className="muted">Level {level.level} · {level.into} / {level.span} XP</span>
        <Barbell fraction={level.fraction} />
      </div>
    </div>
  )
}
