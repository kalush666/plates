import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { isBestStreak } from '../domain/streak'
import { ACHIEVEMENTS } from '../domain/achievements'
import { loadGame } from '../db/game'
import { db, getSettings } from '../db/schema'
import { Barbell } from './Barbell'
import { DataSection } from './DataSection'
import { ImportFlow } from './ImportFlow'
import { Credits } from './Credits'
import { Memories } from './Memories'
import { Settings } from './Settings'
import { StreakCalendar } from './StreakCalendar'
import { RecapScreen } from './RecapScreen'
import { BodyScreen } from './BodyScreen'
import { Shortcuts } from './Shortcuts'
import { Quests } from './Quests'
import { Glyph, Icon, type IconName } from './icons'

type View = 'main' | 'streak' | 'recap' | 'body' | 'shortcuts' | 'quests' | 'settings' | 'data' | 'achievements' | 'credits'
const ROWS: { view: Exclude<View, 'main'>; label: string; icon: IconName }[] = [
  { view: 'achievements', label: 'Achievements', icon: 'trophy' },
  { view: 'quests', label: 'Quests and medals', icon: 'medal' },
  { view: 'streak', label: 'Streak calendar', icon: 'flame' },
  { view: 'recap', label: 'Weekly recap', icon: 'calendar' },
  { view: 'body', label: 'Body', icon: 'body' },
  { view: 'settings', label: 'Settings', icon: 'settings' },
  { view: 'data', label: 'Data', icon: 'data' },
  { view: 'shortcuts', label: 'Shortcuts', icon: 'link' },
  { view: 'credits', label: 'Credits', icon: 'info' },
]

export function You() {
  const [view, setView] = useState<View>('main')
  const [csv, setCsv] = useState<string>()
  const game = useLiveQuery(async () => { await Promise.all([db.workouts.count(), db.settings.count()]); return loadGame() }, [])
  const settings = useLiveQuery(() => getSettings(), [])
  const unlocks = useLiveQuery(async () => new Map((await db.unlocks.toArray()).map((u) => [u.achievementId, u.unlockedAt])), [], new Map<string, number>())
  if (csv !== undefined) return <ImportFlow text={csv} onClose={() => setCsv(undefined)} />
  if (!game || !settings) return null
  const { level, streak } = game

  if (view !== 'main') {
    const title = ROWS.find((r) => r.view === view)!.label
    return (
      <>
        <button className="back" aria-label="Back to You" onClick={() => setView('main')}><Glyph name="back" />You</button>
        <h1>{title}</h1>
        {view === 'streak' && <StreakCalendar current={streak.current} longest={streak.longest} />}
        {view === 'recap' && <RecapScreen />}
        {view === 'body' && <BodyScreen />}
        {view === 'quests' && <Quests />}
        {view === 'shortcuts' && <Shortcuts />}
        {view === 'settings' && <Settings settings={settings} />}
        {view === 'data' && <DataSection onImport={setCsv} />}
        {view === 'credits' && <Credits />}
        {view === 'achievements' && (
          <ul className="list flat">
            {ACHIEVEMENTS.map((a) => {
              const got = unlocks.has(a.id)
              return (
                <li key={a.id} className={`row static ach${got ? ' got' : ''}`}>
                  <Icon name="trophy" size={24} />
                  <span className="stack grow"><span className="t">{a.name}</span><span className="muted s">{a.description}{!got && a.needsBodyweight && settings.bodyweightKg === undefined ? ' (set bodyweight)' : ''}</span></span>
                  {got ? <span className="muted">{new Date(unlocks.get(a.id)!).toLocaleDateString()}</span> : <span className="muted lock"><Glyph name="lock" size={16} /><span>Locked</span></span>}
                </li>
              )
            })}
          </ul>
        )}
      </>
    )
  }

  return (
    <>
      <h1>You</h1>
      <p className="big"><span className="num">{level.level === 0 ? 'Just starting' : `Level ${level.level}`}</span></p>
      <Barbell fraction={level.fraction} />
      <p className="muted">{level.into} / {level.span} XP to level {level.level + 1} · {game.totalXp} XP total</p>
      <section className="streak-row" aria-label="Streak">
        <Icon name="flame" size={32} />
        <div>
          <p className="streak-main"><span className="num">{streak.current}</span> <span>{streak.current === 1 ? 'day' : 'days'}</span> <span className="muted">· best {streak.longest}</span>{isBestStreak(streak) && <> <span className="pr-pill">Best streak</span></>}</p>
          <p className="muted s">{streak.doneThisWeek} of {settings.weeklyGoal} workouts this week</p>
        </div>
      </section>
      <Memories />
      <ul className="list flat nav-list">
        {ROWS.map((r) => (
          <li key={r.view}><button className="row" onClick={() => setView(r.view)}><span className="row-label"><Icon name={r.icon} />{r.label}</span><Glyph name="chevron" className="trail" /></button></li>
        ))}
      </ul>
    </>
  )
}
