import { exportBackup, markBackedUp } from '../db/importExport'
import { backupFileName } from '../domain/reminders'
import { saveTextFile } from './files'

/** One tap: builds the backup, opens the share sheet (or downloads), and records the time only if it was saved. */
export async function backUpNow(now = Date.now()): Promise<'saved' | 'cancelled'> {
  const result = await saveTextFile(backupFileName(now), await exportBackup(undefined, now), 'application/json')
  if (result === 'saved') await markBackedUp(undefined, now)
  return result
}
