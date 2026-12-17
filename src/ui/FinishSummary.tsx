import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { saveWorkoutAsRoutine } from '../db/routines'
import { ACHIEVEMENTS } from '../domain/achievements'
import { MEDALS } from '../domain/quests'
import type { FinishSummary as Summary } from '../domain/game'
import type { PrKind } from '../domain/types'
import { db, getSettings } from '../db/schema'
import { toDisplay } from '../domain/units'
import { describePr, headlinePrs } from '../domain/prText'
import { Barbell } from './Barbell'
import { Icon } from './icons'

const KIND_LABEL: Record<PrKind, string> = { e1rm: 'Estimated 1RM', heaviest: 'Heaviest weight', repsAtWeight: 'Most reps at this weight', workoutVolume: 'Best workout volume' }

export function FinishSummary({ summary, onClose }: { summary: Summary; onClose: () => void }) {
  const names = useLiveQuery(async () => new Map((await db.exercises.toArray()).map((e) => [e.id, e.name])), [], new Map<string, string>())
  const totals = useLiveQuery(async () => {
    const [w, sets, settings] = await Promise.all([db.workouts.get(summary.workoutId), db.sets.where('workoutId').equals(summary.workoutId).toArray(), getSettings()])
    const vol = sets.filter((x) => !x.isWarmup).reduce((a, x) => a + x.weightKg * x.reps, 0)
    const mins = w && w.endedAt > w.startedAt ? Math.round((w.endedAt - w.startedAt) / 60000) : 0
    return { mins, sets: sets.length, vol: Math.round(toDisplay(vol, settings.unit)), unit: settings.unit }
  }, [summary.workoutId])
  const [saved, setSaved] = useState(false)
  const unit = totals?.unit ?? 'kg'
  const leveledUp = summary.levelAfter > summary.levelBefore
  return (
    <div className="app">
      <main className="screen">
        <h1>Workout saved</h1>
        <div className="hero"><span className="num">+{summary.xp}</span><span className="muted">XP earned</span></div>
        {totals && (
          <dl className="stats" aria-label="Workout totals">
            <div><dt>Time</dt><dd className="num">{totals.mins > 0 ? `${totals.mins} min` : '–'}</dd></div>
            <div><dt>Sets</dt><dd className="num">{totals.sets}</dd></div>
            <div><dt>Volume</dt><dd className="num">{totals.vol} {totals.unit}</dd></div>
          </dl>
        )}
        {leveledUp && (
          <section>
            <h2 className="section">Level {summary.levelAfter}</h2>
            {summary.levelProgress && <p className="muted s">{summary.levelProgress.into} / {summary.levelProgress.span} XP to level {summary.levelAfter + 1}</p>}
            <Barbell fraction={summary.levelProgress?.fraction ?? 1} slideIn />
          </section>
        )}
        {summary.prs.length > 0 && (
          <section>
            <h2 className="section">Records</h2>
            <ul className="list flat">
              {summary.prs.map((p, i) => (
                <li key={i} className="row static">
                  <span className="stack"><span className="t">{names.get(p.exerciseId) ?? 'Exercise'}</span>
                    {p.details.length > 0
                      ? headlinePrs(p.details).map((d, j) => <span key={j} className="muted s">{describePr(d, unit)}</span>)
                      : <span className="muted s">{p.kinds === 'volume' ? 'Best workout volume' : p.kinds.map((k) => KIND_LABEL[k]).join(', ')}</span>}</span>
                  <span className="pr-pill">PR</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(summary.quests?.length ?? 0) > 0 && (
          <section>
            <h2 className="section">Quest complete</h2>
            <ul className="list flat">
              {summary.quests!.map((q) => <li key={q.id} className="row static"><Icon name="quest" size={24} /><span className="stack grow"><span className="t">{q.title}</span><span className="muted s">Weekly quest</span></span></li>)}
            </ul>
          </section>
        )}
        {(summary.unlocked.length > 0 || (summary.medals?.length ?? 0) > 0) && (
          <section>
            <h2 className="section">Unlocked</h2>
            <ul className="list flat">
              {summary.unlocked.map((id) => {
                const a = ACHIEVEMENTS.find((x) => x.id === id)!
                return <li key={id} className="row static"><Icon name="trophy" size={24} /><span className="stack grow"><span className="t">{a.name}</span><span className="muted s">{a.description}</span></span></li>
              })}
              {summary.medals?.map((id) => {
                const m = MEDALS.find((x) => x.id === id)!
                return <li key={id} className="row static"><Icon name="medal" size={24} /><span className="stack grow"><span className="t">{m.name}</span><span className="muted s">{m.description}</span></span></li>
              })}
            </ul>
          </section>
        )}
      </main>
      <footer className="actions">
        <button className="pill grow" disabled={saved} onClick={async () => setSaved(!!(await saveWorkoutAsRoutine(summary.workoutId)))}>{saved ? 'Saved as routine' : 'Save as routine'}</button>
        <button className="pill primary grow" onClick={onClose}>Done</button>
      </footer>
    </div>
  )
}
