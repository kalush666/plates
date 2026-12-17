import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ACHIEVEMENTS } from '../domain/achievements'
import { loadGame } from '../db/game'
import { db, getSettings, saveSettings } from '../db/schema'
import { Barbell } from './Barbell'
import { DataSection } from './DataSection'
import { ImportFlow } from './ImportFlow'
import { Credits } from './Credits'
import { Memories } from './Memories'
import { Glyph, Icon, type IconName } from './icons'

type View = 'main' | 'settings' | 'data' | 'achievements' | 'credits'
const ROWS: { view: Exclude<View, 'main'>; label: string; icon: IconName }[] = [
  { view: 'achievements', label: 'Achievements', icon: 'trophy' },
  { view: 'settings', label: 'Settings', icon: 'settings' },
  { view: 'data', label: 'Data', icon: 'data' },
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
        {view === 'settings' && (
          <>
            <ul className="list flat">
              <li><label className="row static setting">
                <span className="stack"><span className="t">Weekly goal</span><span className="muted s">Workouts per week, 1 to 14</span></span>
                <input className="search num-in" type="number" inputMode="numeric" min={1} max={14} value={settings.weeklyGoal}
                  onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 14) void saveSettings({ weeklyGoal: v }) }} />
              </label></li>
              <li><label className="row static setting">
                <span className="stack"><span className="t">Bodyweight (kg)</span><span className="muted s">For bodyweight and assisted lifts</span></span>
                <input className="search num-in" type="number" inputMode="decimal" min={20} max={400} step={0.1} value={settings.bodyweightKg ?? ''}
                  onChange={(e) => { const v = Number(e.target.value); void saveSettings({ bodyweightKg: e.target.value && v >= 20 && v <= 400 ? v : undefined }) }} />
              </label></li>
            </ul>
          </>
        )}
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
          <p className="streak-main"><span className="num">{streak.current}</span> <span>{streak.current === 1 ? 'day' : 'days'}</span> <span className="muted">· best {streak.longest}</span></p>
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
