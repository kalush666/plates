import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { saveWorkoutAsRoutine } from '../db/routines'
import { ACHIEVEMENTS } from '../domain/achievements'
import type { FinishSummary as Summary } from '../domain/game'
import type { PrKind } from '../domain/types'
import { db } from '../db/schema'
import { Barbell } from './Barbell'

const KIND_LABEL: Record<PrKind, string> = { e1rm: 'Estimated 1RM', heaviest: 'Heaviest weight', repsAtWeight: 'Most reps at this weight', workoutVolume: 'Best workout volume' }

export function FinishSummary({ summary, onClose }: { summary: Summary; onClose: () => void }) {
  const names = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e.name])), [], new Map<string, string>())
  const [saved, setSaved] = useState(false)
  const leveledUp = summary.levelAfter > summary.levelBefore
  return (
    <div className="app">
      <main className="screen">
        <h1>Workout saved</h1>
        <div className="card hero-xp"><span className="num">+{summary.xp}</span><span className="muted">XP earned</span></div>
        {leveledUp && (
          <section>
            <h2 className="section">Level {summary.levelAfter}</h2>
            <Barbell fraction={1} slideIn />
          </section>
        )}
        {summary.prs.length > 0 && (
          <section>
            <h2 className="section">Records</h2>
            <ul className="list">
              {summary.prs.map((p, i) => (
                <li key={i} className="row static">
                  <span>{names.get(p.exerciseId) ?? 'Exercise'}</span>
                  <span className="muted">{p.kinds === 'volume' ? 'Best workout volume' : p.kinds.map((k) => KIND_LABEL[k]).join(', ')}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {summary.unlocked.length > 0 && (
          <section>
            <h2 className="section">Unlocked</h2>
            <ul className="list">
              {summary.unlocked.map((id) => {
                const a = ACHIEVEMENTS.find((x) => x.id === id)!
                return <li key={id} className="row static"><span>{a.name}</span><span className="muted">{a.description}</span></li>
              })}
            </ul>
          </section>
        )}
        <button className="btn tonal wide" disabled={saved} onClick={async () => setSaved(!!(await saveWorkoutAsRoutine(summary.workoutId)))}>{saved ? 'Saved as routine' : 'Save as routine'}</button>
      </main>
      <footer className="actions"><button className="btn" onClick={onClose}>Done</button></footer>
    </div>
  )
}
