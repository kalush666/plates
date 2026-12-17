import { useState } from 'react'
import { BackupError, decodeBackup, toStrongCsv } from '../domain/backup'
import { exportBackup, readAll, restoreBackup } from '../db/importExport'
import { getSettings } from '../db/schema'
import { pickTextFile, saveTextFile } from './files'
import { useUndo } from './undo'

const today = () => new Date().toISOString().slice(0, 10)

export function DataSection({ onImport }: { onImport: (csv: string) => void }) {
  const offerUndo = useUndo()
  const [msg, setMsg] = useState('')

  const importCsv = async () => { const t = await pickTextFile('.csv,text/csv'); if (t !== undefined) onImport(t) }
  const backup = async () => { await saveTextFile(`plates-backup-${today()}.json`, await exportBackup(), 'application/json'); setMsg('Backup saved.') }
  const csv = async () => {
    const [data, s] = await Promise.all([readAll(), getSettings()])
    await saveTextFile(`plates-strong-${today()}.csv`, toStrongCsv(data.workouts, data.sets, data.exercises, s.unit), 'text/csv')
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

  const items: [string, string, string, () => void][] = [
    ['Import from Strong or Hevy', 'Add workouts from a CSV export', 'CSV', importCsv],
    ['Export backup', 'Everything, as a JSON file', 'JSON', backup],
    ['Restore backup', 'Replaces all data on this device', 'JSON', restore],
    ['Export workouts', 'Your log, as a Strong CSV file', 'CSV', csv],
  ]
  return (
    <>
      <ul className="list flat">
        {items.map(([title, sub, kind, run]) => (
          <li key={title}><button className="row" onClick={run}>
            <span className="stack"><span className="t">{title}</span><span className="muted s">{sub}</span></span>
            <span className="tag">{kind}</span>
          </button></li>
        ))}
      </ul>
      {msg && <p role="status" className="muted">{msg}</p>}
    </>
  )
}
