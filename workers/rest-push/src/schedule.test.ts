import { describe, expect, it } from 'vitest'
import { afterPush, alarmTime, classifyStatus, MAX_ATTEMPTS, RateLimiter, RETRY_BASE_MS } from './schedule'

describe('alarmTime', () => {
  it('is now plus the delay in ms', () => expect(alarmTime(1000, 90)).toBe(91_000))
})

describe('classifyStatus', () => {
  it('maps push service answers', () => {
    expect(classifyStatus(201)).toBe('delivered')
    expect(classifyStatus(404)).toBe('gone')
    expect(classifyStatus(410)).toBe('gone')
    expect(classifyStatus(429)).toBe('retry')
    expect(classifyStatus(503)).toBe('retry')
    expect(classifyStatus(400)).toBe('failed')
    expect(classifyStatus(403)).toBe('failed')
  })
})

describe('afterPush', () => {
  it('finishes on delivered, gone and failed', () => {
    for (const o of ['delivered', 'gone', 'failed'] as const) expect(afterPush(o, 1, 0)).toEqual({ done: true })
  })
  it('retries with a growing wait, then gives up', () => {
    expect(afterPush('retry', 1, 100)).toEqual({ done: false, retryAtMs: 100 + RETRY_BASE_MS })
    expect(afterPush('retry', 2, 100)).toEqual({ done: false, retryAtMs: 100 + 2 * RETRY_BASE_MS })
    expect(afterPush('retry', MAX_ATTEMPTS, 100)).toEqual({ done: true })
  })
})

describe('RateLimiter', () => {
  it('allows the limit per window per key, then resets', () => {
    const r = new RateLimiter(2, 1000)
    expect([r.allow('a', 0), r.allow('a', 1), r.allow('a', 2)]).toEqual([true, true, false])
    expect(r.allow('b', 3)).toBe(true)
    expect(r.allow('a', 1000)).toBe(true)
  })
  it('stays bounded in memory', () => {
    const r = new RateLimiter(1, 1000, 3)
    for (let i = 0; i < 20; i++) r.allow(`k${i}`, i)
    expect(r.allow('new', 21)).toBe(true)
  })
})
