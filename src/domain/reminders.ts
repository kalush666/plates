export const BACKUP_REMINDER_MS = 7 * 24 * 60 * 60 * 1000

/** True when there is data worth saving and no backup in the last 7 days (or never). */
export function backupDue(workoutCount: number, lastBackupAt: number | undefined, now: number): boolean {
  if (workoutCount === 0) return false
  return lastBackupAt === undefined || now - lastBackupAt >= BACKUP_REMINDER_MS
}
