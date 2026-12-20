import { describe, expect, it } from 'vitest'
import { checkWorkerUrl, isTimerId, isVapidKey, planPush, pushDelaySec, pushSupport, restPushActive, restPushUrl } from './restPush'

const KEY = 'BOJk4i7NhrTwzfWtlZc-qb9bkXRvQQ3R3TM1unSiliY_PLYauNuvadlpG8uRlEwl9EsiQuyMQZEXUTVgVxvVJIE'

describe('checkWorkerUrl', () => {
  it('accepts https and strips the trailing slash', () => {
    expect(checkWorkerUrl(' https://plates-rest-push.me.workers.dev/ ')).toEqual({ ok: true, url: 'https://plates-rest-push.me.workers.dev' })
    expect(checkWorkerUrl('https://example.com/api/')).toEqual({ ok: true, url: 'https://example.com/api' })
  })
  it('refuses http, credentials, query, fragment and junk', () => {
    for (const u of ['http://example.com', 'https://user:pw@example.com', 'https://user@example.com', 'https://example.com/?a=1', 'https://example.com/#x', 'example.com', '', '   ', 'ftp://x.y', 'javascript:alert(1)']) {
      expect(checkWorkerUrl(u).ok, u).toBe(false)
    }
  })
})

describe('isVapidKey', () => {
  it('accepts a 65-byte uncompressed point', () => expect(isVapidKey(KEY)).toBe(true))
  it('refuses other things', () => {
    for (const k of ['', 'abc', KEY.slice(1), KEY + 'A', KEY.replace('B', 'C'), 'x'.repeat(87), KEY.replace(/.$/, '+')]) expect(isVapidKey(k), k).toBe(false)
  })
})

describe('restPushActive', () => {
  const on = { enabled: true, workerUrl: 'https://w.example.com' }
  it('is off by default and when the switch is off or the URL is invalid', () => {
    expect(restPushActive(undefined)).toBe(false)
    expect(restPushActive({ ...on, enabled: false })).toBe(false)
    expect(restPushActive({ ...on, workerUrl: 'http://w.example.com' })).toBe(false)
    expect(restPushActive({ ...on, workerUrl: '' })).toBe(false)
    expect(restPushActive(on)).toBe(true)
  })
  it('returns the normalised URL', () => {
    expect(restPushUrl({ ...on, workerUrl: 'https://w.example.com/' })).toBe('https://w.example.com')
    expect(restPushUrl(undefined)).toBeNull()
  })
})

describe('pushSupport', () => {
  const all = { serviceWorker: true, pushManager: true, notification: true, standalone: false, ios: false }
  it('ok when the APIs exist', () => expect(pushSupport(all)).toBe('ok'))
  it('iOS tab (no PushManager) asks to install; other browsers are unsupported', () => {
    expect(pushSupport({ ...all, pushManager: false, ios: true })).toBe('needs-install')
    expect(pushSupport({ ...all, pushManager: false, notification: false, ios: true, standalone: true })).toBe('unsupported')
    expect(pushSupport({ ...all, pushManager: false })).toBe('unsupported')
    expect(pushSupport({ ...all, serviceWorker: false })).toBe('unsupported')
  })
})

describe('pushDelaySec', () => {
  it('rounds up and respects the Worker limits', () => {
    expect(pushDelaySec(10_001, 0)).toBe(11)
    expect(pushDelaySec(1_000, 0)).toBe(1)
    expect(pushDelaySec(900_000, 0)).toBe(900)
    expect(pushDelaySec(900_001, 0)).toBeNull()
    expect(pushDelaySec(0, 0)).toBeNull()
    expect(pushDelaySec(100, 5000)).toBeNull()
  })
})

describe('isTimerId', () => {
  it('matches what the Worker accepts', () => {
    expect(isTimerId('3f2b8c1e-5a47-4d0e-9b1a-2c7e6f8d9a10')).toBe(true)
    for (const v of ['short', 'a'.repeat(65), 'has space aaaaaaaaaa', 5, null]) expect(isTimerId(v)).toBe(false)
  })
})

describe('planPush', () => {
  const cur = { id: 'a'.repeat(20), endsAt: 100_000 }
  it('schedules a new rest and replaces the old one when the end changes', () => {
    expect(planPush(null, 60_000, 0)).toEqual({ kind: 'schedule' })
    expect(planPush(cur, 130_000, 0)).toEqual({ kind: 'schedule', replace: cur.id })
  })
  it('does nothing for the same end time (reload) or no rest and nothing scheduled', () => {
    expect(planPush(cur, 100_000, 0)).toEqual({ kind: 'none' })
    expect(planPush(null, undefined, 0)).toEqual({ kind: 'none' })
  })
  it('cancels on skip; no network when the rest already ended', () => {
    expect(planPush(cur, undefined, 50_000)).toEqual({ kind: 'cancel', id: cur.id, network: true })
    expect(planPush(cur, undefined, 100_001)).toEqual({ kind: 'cancel', id: cur.id, network: false })
  })
  it('cancels instead of scheduling when the new end is past or too far', () => {
    expect(planPush(cur, 40_000, 50_000)).toEqual({ kind: 'cancel', id: cur.id, network: true })
    expect(planPush(null, 2_000_000, 0)).toEqual({ kind: 'none' })
  })
})
