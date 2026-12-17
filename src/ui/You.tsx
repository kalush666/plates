import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { ACHIEVEMENTS } from '../domain/achievements'
import { loadGame } from '../db/game'
import { db, getSettings, saveSettings } from '../db/schema'
import { Barbell } from './Barbell'
import { DataSection } from './DataSection'
import { ImportFlow } from './ImportFlow'

export function You() {
  const [csv, setCsv] = useState<string>()
  const game = useLiveQuery(async () => { await Promise.all([db.workouts.count(), db.settings.count()]); return loadGame() }, [])
  const settings = useLiveQuery(() => getSettings(), [])
  const unlocks = useLiveQuery(async () => new Map((await db.unlocks.toArray()).map((u) => [u.achievementId, u.unlockedAt])), [], new Map<string, number>())
  if (csv !== undefined) return <ImportFlow text={csv} onClose={() => setCsv(undefined)} />
  if (!game || !settings) return null
  const { level, streak } = game
  return (
    <>
      <h1>You</h1>
      <p className="big"><span className="num">Level {level.level}</span></p>
      <Barbell fraction={level.fraction} />
      <p className="muted">{level.into} / {level.span} XP to level {level.level + 1} · {game.totalXp} XP total</p>

      <h2 className="section">Streak</h2>
      <p>
        <span className="num big">{streak.current}</span> <span className="muted">{streak.current === 1 ? 'week' : 'weeks'} · best {streak.longest} · {streak.freezes} {streak.freezes === 1 ? 'freeze' : 'freezes'}</span>
      </p>
      <p className="muted">{streak.doneThisWeek} of {settings.weeklyGoal} workouts this week</p>

      <h2 className="section">Settings</h2>
      <label className="field">Weekly goal
        <input className="search" type="number" inputMode="numeric" min={1} max={14} value={settings.weeklyGoal}
          onChange={(e) => { const v = Math.round(Number(e.target.value)); if (v >= 1 && v <= 14) void saveSettings({ weeklyGoal: v }) }} />
      </label>
      <label className="field">Bodyweight (kg)
        <input className="search" type="number" inputMode="decimal" min={20} max={400} step={0.1} value={settings.bodyweightKg ?? ''}
          onChange={(e) => { const v = Number(e.target.value); void saveSettings({ bodyweightKg: e.target.value && v >= 20 && v <= 400 ? v : undefined }) }} />
      </label>

      <DataSection onImport={setCsv} />

      <h2 className="section">Achievements</h2>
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
    </>
  )
}
