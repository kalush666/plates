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
import { Icon, type IconName } from './icons'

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
        <button className="link back" onClick={() => setView('main')}>‹ You</button>
        <h1>{title}</h1>
        {view === 'settings' && (
          <>
            <label className="field">Weekly goal
              <input className="search" type="number" inputMode="numeric" min={1} max={14} value={settings.weeklyGoal}
                onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 14) void saveSettings({ weeklyGoal: v }) }} />
            </label>
            <label className="field">Bodyweight (kg)
              <input className="search" type="number" inputMode="decimal" min={20} max={400} step={0.1} value={settings.bodyweightKg ?? ''}
                onChange={(e) => { const v = Number(e.target.value); void saveSettings({ bodyweightKg: e.target.value && v >= 20 && v <= 400 ? v : undefined }) }} />
            </label>
          </>
        )}
        {view === 'data' && <DataSection onImport={setCsv} />}
        {view === 'credits' && <Credits />}
        {view === 'achievements' && (
          <ul className="list">
            {ACHIEVEMENTS.map((a) => {
              const got = unlocks.has(a.id)
              return (
                <li key={a.id} className={`row static ach${got ? ' got' : ''}`}>
                  <span><strong>{a.name}</strong><br /><small className="muted">{a.description}{!got && a.needsBodyweight && settings.bodyweightKg === undefined ? ' (set bodyweight)' : ''}</small></span>
                  <span className="muted">{got ? new Date(unlocks.get(a.id)!).toLocaleDateString() : 'Locked'}</span>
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
      <section className="card" aria-label="Streak">
        <Icon name="flame" size={40} />
        <div>
          <span className="num big">{streak.current}</span> <span className="muted">{streak.current === 1 ? 'day' : 'days'} · best {streak.longest}</span>
          <p className="muted">{streak.doneThisWeek} of {settings.weeklyGoal} workouts this week</p>
        </div>
      </section>
      <Memories />
      <ul className="list">
        {ROWS.map((r) => (
          <li key={r.view}><button className="row" onClick={() => setView(r.view)}><span className="row-label"><Icon name={r.icon} />{r.label}</span><span className="muted">›</span></button></li>
        ))}
      </ul>
    </>
  )
}
