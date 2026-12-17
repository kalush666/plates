import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { backupDue } from '../domain/reminders'
import { exportBackup } from '../db/importExport'
import { db, getSettings, saveSettings } from '../db/schema'
import { saveTextFile } from './files'

const isInstalled = () =>
  (navigator as Navigator & { standalone?: boolean }).standalone === true || matchMedia('(display-mode: standalone)').matches

/** First-run Home Screen tip and the weekly backup nudge. Both are quiet text with one action. */
export function Notices() {
  const state = useLiveQuery(async () => ({ s: await getSettings(), workouts: await db.workouts.count() }), [])
  const [now] = useState(() => Date.now())
  if (!state) return null
  const { s, workouts } = state
  const showInstall = !s.installHintDismissed && !isInstalled()
  const showBackup = backupDue(workouts, s.lastBackupAt, now)
  const backUp = async () => saveTextFile(`plates-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup(), 'application/json')
  return (
    <>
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
