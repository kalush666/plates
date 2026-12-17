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

  return (
    <>
      <h2 className="section">Data</h2>
      <ul className="list">
        <li><button className="row" onClick={importCsv}><span>Import from Strong or Hevy</span><span className="muted">CSV</span></button></li>
        <li><button className="row" onClick={backup}><span>Export backup</span><span className="muted">JSON</span></button></li>
        <li><button className="row" onClick={restore}><span>Restore backup</span><span className="muted">Replaces all data</span></button></li>
        <li><button className="row" onClick={csv}><span>Export workouts</span><span className="muted">Strong CSV</span></button></li>
      </ul>
      {msg && <p role="status" className="muted">{msg}</p>}
    </>
  )
}
