import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { backupDue } from '../domain/reminders'
import { exportBackup } from '../db/importExport'
import { db, getSettings, saveSettings } from '../db/schema'
import { addDays, computeStreak, dayKey, streakAtRisk, weekStart } from '../domain/streak'
import { toggleRestDay } from '../db/schedule'
import { useUndo } from './undo'
import { recapDue } from '../domain/weekSummary'
import { loadRecap } from '../db/recap'
import { saveTextFile } from './files'
import { Glyph } from './icons'
import { Sheet } from './Sheet'
import { WeekRecap } from './WeekRecap'

const isInstalled = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches

/** First-run Home Screen tip and the weekly backup nudge. Both are quiet text with one action. */
export function Notices() {
  const offerUndo = useUndo()
  const state = useLiveQuery(async () => {
    const [s, starts, rest] = await Promise.all([getSettings(), db.workouts.orderBy('startedAt').keys(), db.restDays.toArray()])
    return { s, workouts: starts.length, starts: starts as number[], rest: rest.map((r) => r.date) }
  }, [])
  const [now] = useState(() => Date.now())
  const [recapOpen, setRecapOpen] = useState(false)
  const prevStart = addDays(dayKey(weekStart(now)), -7)
  const prev = useLiveQuery(() => loadRecap(prevStart, db, now), [prevStart])
  if (!state) return null
  const { s, workouts } = state
  const atRisk = streakAtRisk(computeStreak(state.starts, state.rest, s.weeklyGoal, now), now)
  const restToday = async () => { await toggleRestDay(dayKey(now)); offerUndo('Marked as rest day', () => toggleRestDay(dayKey(now))) }
  const showInstall = !s.installHintDismissed && !isInstalled()
  const showBackup = backupDue(workouts, s.lastBackupAt, now)
  const showRecap = !!prev && recapDue(now, prev.summary, s.recapDismissed)
  const dismissRecap = () => saveSettings({ recapDismissed: prevStart })
  const backUp = async () => saveTextFile(`plates-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup(), 'application/json')
  return (
    <>
      {atRisk && (
        <section aria-label="Streak at risk" className="notice">
          <p>Your day streak is at risk. Log a workout or take a rest day today to keep it.</p>
          <button className="link" onClick={restToday}>Rest day</button>
        </section>
      )}
      {showRecap && prev && (
        <section aria-label="Weekly recap" className="notice">
          <p>Last week: <span className="num">{prev.summary.workouts}</span> of {prev.summary.goal} workouts{prev.summary.prs > 0 ? `, ${prev.summary.prs} ${prev.summary.prs === 1 ? 'PR' : 'PRs'}` : ''}.</p>
          <button className="link" onClick={() => setRecapOpen(true)}>See recap</button>
          <button className="icon-btn bare" aria-label="Dismiss weekly recap" onClick={dismissRecap}><Glyph name="x" /></button>
        </section>
      )}
      {recapOpen && (
        <Sheet label="Last week" onClose={() => setRecapOpen(false)} footer={<><button className="pill grow" onClick={() => { setRecapOpen(false); void dismissRecap() }}>Dismiss recap</button><button className="pill primary grow" onClick={() => setRecapOpen(false)}>Done</button></>}>
          <WeekRecap start={prevStart} />
        </Sheet>
      )}
      {showInstall && (
        <section aria-label="Install" className="notice">
          <p>Add Plates to your Home Screen: tap Share, then Add to Home Screen. It runs offline and keeps your data safer.</p>
          <button className="link" onClick={() => saveSettings({ installHintDismissed: true })}>Got it</button>
        </section>
      )}
      {showBackup && (
        <section aria-label="Backup" className="notice">
          <p>{s.lastBackupAt === undefined ? 'You have not backed up yet.' : 'Your last backup is over a week old.'} Your data lives only on this device.</p>
          <button className="link" onClick={backUp}>Back up now</button>
        </section>
      )}
    </>
  )
}
