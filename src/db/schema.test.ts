import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { PlatesDB, getSettings, saveSettings, DEFAULT_SETTINGS } from './schema'

describe('settings', () => {
  it('returns defaults, then merges patches', async () => {
    const d = new PlatesDB('test-settings')
    expect(await getSettings(d)).toEqual(DEFAULT_SETTINGS)
    await saveSettings({ weeklyGoal: 4 }, d)
    expect((await getSettings(d)).weeklyGoal).toBe(4)
    expect((await getSettings(d)).restDefaultSec).toBe(90)
  })
})
