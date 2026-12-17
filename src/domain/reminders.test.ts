import { describe, expect, it } from 'vitest'
import { BACKUP_REMINDER_MS, backupDue } from './reminders'

describe('backupDue', () => {
  const now = 1_700_000_000_000
  it('is never due with no workouts', () => expect(backupDue(0, undefined, now)).toBe(false))
  it('is due when never backed up', () => expect(backupDue(1, undefined, now)).toBe(true))
  it('is not due one ms before 7 days', () => expect(backupDue(5, now - BACKUP_REMINDER_MS + 1, now)).toBe(false))
  it('is due at exactly 7 days', () => expect(backupDue(5, now - BACKUP_REMINDER_MS, now)).toBe(true))
})
