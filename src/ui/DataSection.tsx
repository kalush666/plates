import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { BackupError, decodeBackup, toStrongCsv } from '../domain/backup'
import { readAll, restoreBackup } from '../db/importExport'
import { db, getSettings } from '../db/schema'
import { backupStatus } from '../domain/reminders'
import { backUpNow } from './backup'
import { pickTextFile, saveTextFile } from './files'
import { dayKey } from '../domain/streak'
import { ensureLibrary } from '../db/library'
import { parsePlanFile, PlanFileError, resolvePlanFile, type ResolvedPlan } from '../domain/planFile'
import { PlanImport } from './PlanImport'
import { useUndo } from './undo'


export function DataSection({ onImport }: { onImport: (csv: string) => void }) {
  const offerUndo = useUndo()
  const [msg, setMsg] = useState('')
  const [preview, setPreview] = useState<{ plan: ResolvedPlan; names: Map<string, string> }>()
  const [error, setError] = useState('')

  const importCsv = async () => { const t = await pickTextFile('.csv,text/csv'); if (t !== undefined) onImport(t) }
  const status = useLiveQuery(async () => backupStatus(await db.workouts.count(), (await getSettings()).lastBackupAt, Date.now()), [])
  const backup = async () => setMsg((await backUpNow()) === 'saved' ? 'Backup saved. Keep the file somewhere safe, such as iCloud Drive.' : '')
  const csv = async () => {
    const [data, s] = await Promise.all([readAll(), getSettings()])
    await saveTextFile(`plates-strong-${dayKey(Date.now())}.csv`, toStrongCsv(data.workouts, data.sets, data.exercises, s.unit), 'text/csv')
    setMsg('CSV saved.')
  }
  const restore = async () => {
    const t = await pickTextFile('.json,application/json')
    if (t === undefined) return
    try {
      const previous = await restoreBackup(decodeBackup(t))
      setMsg('')
      offerUndo('Backup restored', () => restoreBackup(previous))
    } catch (e) {
      setMsg(e instanceof BackupError ? e.message : 'Could not restore that file.')
    }
  }

  const importPlanFile = async () => {
    const t = await pickTextFile('.json,application/json')
    if (t === undefined) return
    setMsg(''); setError('')
    try {
      const file = parsePlanFile(t)
      await ensureLibrary()
      const library = await db.exercises.toArray()
      const plan = resolvePlanFile(file, library, () => crypto.randomUUID())
      setPreview({ plan, names: new Map([...library, ...plan.newExercises].map((e) => [e.id, e.name])) })
    } catch (e) {
      setError(e instanceof PlanFileError ? e.message : 'Could not read that plan file.')
    }
  }

  const items: [string, string, string, () => void][] = [
    ['Import from Strong or Hevy', 'Add workouts from a CSV export', 'CSV', importCsv],
    ['Import plan', 'Routines and weekly schedule from a plan file', 'JSON', importPlanFile],
    ['Restore backup', 'Replaces all data on this device', 'JSON', restore],
    ['Export workouts', 'Your log, as a Strong CSV file', 'CSV', csv],
  ]
  return (
    <>
      {status && (
        <section className={`backup-card ${status.level}`} aria-label="Backup">
          <p className="t">{status.headline}</p>
          <p className="muted s">{status.detail}</p>
          <button className="pill primary" onClick={() => void backup()}>Back up now</button>
          <p className="muted s">One tap opens the share sheet. On iPhone choose Save to Files, then iCloud Drive. Apps cannot save there silently, so each backup needs a tap.</p>
        </section>
      )}
      <ul className="list flat">
        {items.map(([title, sub, kind, run]) => (
          <li key={title}><button className="row" onClick={run}>
            <span className="stack"><span className="t">{title}</span><span className="muted s">{sub}</span></span>
            <span className="tag">{kind}</span>
          </button></li>
        ))}
      </ul>
      {error && <p role="alert" className="error">{error}</p>}
      {preview && <PlanImport plan={preview.plan} names={preview.names} onClose={() => setPreview(undefined)} />}
      {msg && <p role="status" className="muted">{msg}</p>}
    </>
  )
}
