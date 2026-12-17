import type { GameState } from '../domain/game'
import { Barbell } from './Barbell'
import { Icon } from './icons'

/** Round level badge with the barbell level bar, and the day-streak flame. */
export function LevelBadge({ game }: { game: GameState }) {
  const { level, streak } = game
  return (
    <div className="badge-row">
      <div className="badge" role="img" aria-label={`Level ${level.level}`}><span className="num">{level.level}</span></div>
      <div className="badge-bar">
        <span className="muted">Level {level.level} · {level.into} / {level.span} XP</span>
        <Barbell fraction={level.fraction} />
      </div>
      <div className="flame" role="img" aria-label={`${streak.current} day streak`}>
        <Icon name="flame" size={22} />
        <span className="num">{streak.current}</span>
      </div>
    </div>
  )
}
