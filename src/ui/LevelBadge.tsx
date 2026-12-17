import type { GameState } from '../domain/game'
import { Barbell } from './Barbell'
import { Icon } from './icons'

/** Round level badge with the barbell level bar, and the day-streak flame. */
export function LevelBadge({ game }: { game: GameState }) {
  const { level, streak } = game
  return (
    <div className="badge-row">
      <div className={`badge${level.level === 0 ? ' new' : ''}`} role="img" aria-label={level.level === 0 ? 'New, level 1 at 100 XP' : `Level ${level.level}`}><span className="num">{level.level === 0 ? 'New' : level.level}</span></div>
      <div className="badge-bar">
        <span className="muted">{level.level === 0 ? `Just starting · ${level.into} / ${level.span} XP to level 1` : `Level ${level.level} · ${level.into} / ${level.span} XP`}</span>
        <Barbell fraction={level.fraction} />
      </div>
      <div className="flame" role="img" aria-label={`${streak.current} day streak`}>
        <Icon name="flame" size={22} />
        <span className="num">{streak.current}</span>
      </div>
    </div>
  )
}
