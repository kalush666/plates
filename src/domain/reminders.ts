export const BACKUP_REMINDER_MS = 7 * 24 * 60 * 60 * 1000

/** True when there is data worth saving and no backup in the last 7 days (or never). */
export function backupDue(workoutCount: number, lastBackupAt: number | undefined, now: number): boolean {
  if (workoutCount === 0) return false
  return lastBackupAt === undefined || now - lastBackupAt >= BACKUP_REMINDER_MS
}

const p2 = (n: number) => String(n).padStart(2, '0')

/** Files-friendly name: no colons or slashes, sorts by date, never the same twice (local time). */
export function backupFileName(now: number): string {
  const d = new Date(now)
  return `Plates backup ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}${p2(d.getMinutes())}.json`
}

const DAY = 24 * 60 * 60 * 1000

/** "today", "yesterday" or "N days ago", by calendar day. */
export function daysAgoText(then: number, now: number): string {
  const a = new Date(then), b = new Date(now)
  const days = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / DAY)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

export interface BackupStatus {
  /** ok: backed up within a week. due: older. never: data but no backup. empty: nothing to save yet. */
  level: 'ok' | 'due' | 'never' | 'empty'
  headline: string
  detail: string
}

/** What the Data screen says about your backup. Honest about iOS: every backup needs a tap and a place to save it. */
export function backupStatus(workoutCount: number, lastBackupAt: number | undefined, now: number): BackupStatus {
  if (workoutCount === 0 && lastBackupAt === undefined) return { level: 'empty', headline: 'Nothing to back up yet', detail: 'Finish a workout first. Your data lives only on this device.' }
  if (lastBackupAt === undefined) return { level: 'never', headline: 'Not backed up yet', detail: 'Your data lives only on this device. Save a copy to iCloud Drive or Files.' }
  const when = daysAgoText(lastBackupAt, now)
  return backupDue(workoutCount, lastBackupAt, now)
    ? { level: 'due', headline: `Last backup ${when}`, detail: 'Time for a fresh copy. Your data lives only on this device.' }
    : { level: 'ok', headline: `Last backup ${when}`, detail: 'Back up again after a few more workouts.' }
}

/** One line for the Home reminder. */
export function backupReminderText(lastBackupAt: number | undefined, now: number): string {
  return lastBackupAt === undefined
    ? 'Your workouts are only on this phone and not backed up yet.'
    : `Last backup ${daysAgoText(lastBackupAt, now)}. Your workouts are only on this phone.`
}

export type NoticeKind = 'risk' | 'recap' | 'backup' | 'install'

/** Home shows one banner at a time: the most urgent first (streak at risk, weekly recap, backup, install tip). */
export function pickNotice(due: Record<NoticeKind, boolean>): NoticeKind | undefined {
  return (['risk', 'recap', 'backup', 'install'] as const).find((k) => due[k])
}
