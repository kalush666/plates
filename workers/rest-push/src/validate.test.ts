import { describe, expect, it } from 'vitest'
import { isAllowedEndpoint, parseCancel, parseSchedule } from './validate'

const id = '3f2b8c1e-5a47-4d0e-9b1a-2c7e6f8d9a10'
const sub = { endpoint: 'https://web.push.apple.com/QAbc123', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u', auth: 'tBHItJI5svbpez7KI4CCXg' } }
const body = (o: object) => JSON.stringify({ id, subscription: sub, delaySec: 90, ...o })

describe('isAllowedEndpoint', () => {
  it('accepts the known push services over https', () => {
    for (const u of [
      'https://web.push.apple.com/abc', 'https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) expect(isAllowedEndpoint(u), u).toBe(true)
  })
  it('refuses everything else', () => {
    for (const u of [
      'http://web.push.apple.com/abc', 'https://evil.example/abc', 'https://web.push.apple.com.evil.example/abc', 'https://evilweb.push.apple.com/a',
      'https://user:pw@web.push.apple.com/a', 'https://web.push.apple.com:8443/a', 'https://notify.windows.com/a', 'https://x.notify.windows.com.evil.io/a',
      'https://127.0.0.1/a', 'javascript:alert(1)', 'not a url', '', 'https://web.push.apple.com/' + 'a'.repeat(1100),
    ]) expect(isAllowedEndpoint(u), u).toBe(false)
    expect(isAllowedEndpoint(5)).toBe(false)
    expect(isAllowedEndpoint(undefined)).toBe(false)
  })
})

describe('parseSchedule', () => {
  it('accepts a valid request and keeps only known fields', () => {
    const r = parseSchedule(JSON.stringify({ id, delaySec: 1, extra: 1, subscription: { ...sub, expirationTime: null, junk: 1 } }))
    expect(r).toEqual({ ok: true, value: { id, delaySec: 1, subscription: sub } })
  })
  it('bounds the delay to 1..900 whole seconds', () => {
    for (const d of [0, -5, 901, 1.5, '60', null]) expect(parseSchedule(body({ delaySec: d })).ok, String(d)).toBe(false)
    expect(parseSchedule(body({ delaySec: 900 })).ok).toBe(true)
  })
  it('rejects bad ids, endpoints and keys', () => {
    expect(parseSchedule(body({ id: 'short' })).ok).toBe(false)
    expect(parseSchedule(body({ id: '../../etc/passwd/aaaaaaaa' })).ok).toBe(false)
    expect(parseSchedule(body({ subscription: { ...sub, endpoint: 'https://evil.example/x' } })).ok).toBe(false)
    expect(parseSchedule(body({ subscription: { ...sub, keys: { p256dh: 'x', auth: 'y' } } })).ok).toBe(false)
    expect(parseSchedule(body({ subscription: { endpoint: sub.endpoint } })).ok).toBe(false)
  })
  it('rejects non-JSON, non-objects and oversized bodies', () => {
    expect(parseSchedule('nope').ok).toBe(false)
    expect(parseSchedule('[]').ok).toBe(false)
    expect(parseSchedule(body({ pad: 'x'.repeat(3000) }))).toEqual({ ok: false, error: 'Request too large' })
  })
})

describe('parseCancel', () => {
  it('needs a valid id', () => {
    expect(parseCancel(JSON.stringify({ id }))).toEqual({ ok: true, value: { id } })
    expect(parseCancel(JSON.stringify({ id: 1 })).ok).toBe(false)
    expect(parseCancel('{').ok).toBe(false)
  })
})
