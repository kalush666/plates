import { describe, expect, it } from 'vitest'
import { BACKUP_REMINDER_MS, backupDue, backupFileName, backupReminderText, backupStatus, pickNotice, daysAgoText } from './reminders'

describe('backupDue', () => {
  const now = 1_700_000_000_000
  it('is never due with no workouts', () => expect(backupDue(0, undefined, now)).toBe(false))
  it('is due when never backed up', () => expect(backupDue(1, undefined, now)).toBe(true))
  it('is not due one ms before 7 days', () => expect(backupDue(5, now - BACKUP_REMINDER_MS + 1, now)).toBe(false))
  it('is due at exactly 7 days', () => expect(backupDue(5, now - BACKUP_REMINDER_MS, now)).toBe(true))
})

describe('backup status and file name', () => {
  const at = (d: number, h = 12) => new Date(2026, 11, d, h, 5).getTime()
  it('builds a Files-friendly local name', () => {
    expect(backupFileName(new Date(2026, 0, 5, 9, 7).getTime())).toBe('Plates backup 2026-01-05 0907.json')
    expect(backupFileName(at(17, 18))).not.toMatch(/[:/\\]/)
  })
  it('says today, yesterday and N days ago by calendar day', () => {
    expect(daysAgoText(at(17, 0), at(17, 23))).toBe('today')
    expect(daysAgoText(at(16, 23), at(17, 1))).toBe('yesterday')
    expect(daysAgoText(at(10), at(17))).toBe('7 days ago')
  })
  it('reports empty, never, due and ok', () => {
    expect(backupStatus(0, undefined, at(17)).level).toBe('empty')
    expect(backupStatus(3, undefined, at(17)).level).toBe('never')
    expect(backupStatus(3, at(1), at(17))).toMatchObject({ level: 'due', headline: 'Last backup 16 days ago' })
    expect(backupStatus(3, at(15), at(17))).toMatchObject({ level: 'ok', headline: 'Last backup 2 days ago' })
  })
  it('words the Home reminder', () => {
    expect(backupReminderText(undefined, at(17))).toContain('not backed up yet')
    expect(backupReminderText(at(1), at(17))).toContain('16 days ago')
  })
})

describe('pickNotice', () => {
  const none = { risk: false, recap: false, backup: false, install: false }
  it('shows nothing when nothing is due', () => expect(pickNotice(none)).toBeUndefined())
  it('shows only the most urgent banner', () => {
    expect(pickNotice({ risk: true, recap: true, backup: true, install: true })).toBe('risk')
    expect(pickNotice({ ...none, recap: true, backup: true, install: true })).toBe('recap')
    expect(pickNotice({ ...none, backup: true, install: true })).toBe('backup')
    expect(pickNotice({ ...none, install: true })).toBe('install')
  })
})
