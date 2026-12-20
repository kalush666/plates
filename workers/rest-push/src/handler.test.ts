import { describe, expect, it } from 'vitest'
import { configProblem, handleRequest, type HandlerEnv, type TimerStore } from './handler'
import { sendEmptyPush } from './push'
import { RateLimiter } from './schedule'
import { vapidAuthorization } from './vapid'
import { generateVapidKeys } from './vapid'

const ORIGIN = 'https://plates.example.test'
const env: HandlerEnv = { ALLOWED_ORIGIN: ORIGIN }
const id = '3f2b8c1e-5a47-4d0e-9b1a-2c7e6f8d9a10'
const sub = { endpoint: 'https://web.push.apple.com/QAbc123', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u', auth: 'tBHItJI5svbpez7KI4CCXg' } }

function fakeTimers() {
  const calls: string[] = []
  const t: TimerStore = {
    async set(i, s, d, subject) { calls.push(`set ${i} ${s.endpoint} ${d} ${subject}`) },
    async cancel(i) { calls.push(`cancel ${i}`) },
    async publicKey() { return 'PUBKEY' },
  }
  return { t, calls }
}
const call = (path: string, init: RequestInit & { origin?: string | null } = {}, e = env, limiter = new RateLimiter(30, 60_000)) => {
  const { t, calls } = fakeTimers()
  const headers: Record<string, string> = { ...(init.origin === null ? {} : { Origin: init.origin ?? ORIGIN }) }
  return handleRequest(new Request(`https://worker.example.test${path}`, { ...init, headers }), e, t, limiter, 0).then((res) => ({ res, calls }))
}
const post = (path: string, body: unknown, origin?: string | null) => call(path, { method: 'POST', body: JSON.stringify(body), origin })

describe('routes', () => {
  it('health is ok with a valid config', async () => {
    const { res } = await call('/health')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
  })
  it('refuses to run on a malformed config', async () => {
    const bad = { ...env, VAPID_SUBJECT: 'owner@example.invalid' }
    expect(configProblem(bad)).toMatch(/SUBJECT/)
    expect(configProblem({ ALLOWED_ORIGIN: 'http://x.test' })).toMatch(/ALLOWED_ORIGIN/)
    expect(configProblem({})).toBeNull()
    expect((await call('/health', {}, bad)).res.status).toBe(503)
    expect((await call('/schedule', { method: 'POST', body: '{}' }, bad)).res.status).toBe(503)
  })
  it('serves its public key', async () => {
    const r = await call('/vapid-public-key')
    expect(r.res.status).toBe(200)
    expect(await r.res.json()).toEqual({ publicKey: 'PUBKEY' })
    expect((await call('/vapid-public-key', { origin: 'https://evil.example' })).res.status).toBe(403)
  })
  it('uses the configured contact as the VAPID subject', async () => {
    const r = await call('/schedule', { method: 'POST', body: JSON.stringify({ id, subscription: sub, delaySec: 5 }) }, { ALLOWED_ORIGIN: ORIGIN, VAPID_SUBJECT: 'mailto:me@example.invalid' })
    expect(r.calls[0]).toMatch(/mailto:me@example.invalid$/)
  })
  it('schedules and cancels', async () => {
    const s = await post('/schedule', { id, subscription: sub, delaySec: 90 })
    expect(s.res.status).toBe(200)
    expect(s.calls).toEqual([`set ${id} ${sub.endpoint} 90 https://worker.example.test`])
    const c = await post('/cancel', { id })
    expect(c.calls).toEqual([`cancel ${id}`])
  })
  it('rejects bad input with 400 and oversized input with 413', async () => {
    expect((await post('/schedule', { id, subscription: sub, delaySec: 0 })).res.status).toBe(400)
    expect((await post('/schedule', { id, subscription: { ...sub, endpoint: 'https://evil.example/x' }, delaySec: 5 })).calls).toEqual([])
    expect((await post('/schedule', { id, subscription: sub, delaySec: 5, pad: 'x'.repeat(3000) })).res.status).toBe(413)
    expect((await post('/cancel', { id: 'x' })).res.status).toBe(400)
  })
  it('unknown routes are 404', async () => {
    expect((await call('/nope')).res.status).toBe(404)
    expect((await call('/schedule')).res.status).toBe(404)
  })
})

describe('CORS and origin', () => {
  it('answers the preflight only for the allowed origin', async () => {
    const ok = await call('/schedule', { method: 'OPTIONS' })
    expect(ok.res.status).toBe(204)
    expect(ok.res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN)
    const no = await call('/schedule', { method: 'OPTIONS', origin: 'https://evil.example' })
    expect(no.res.status).toBe(403)
    expect(no.res.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })
  it('does not run POSTs from other or missing origins', async () => {
    for (const origin of ['https://evil.example', null]) {
      const r = await post('/schedule', { id, subscription: sub, delaySec: 5 }, origin)
      expect(r.res.status).toBe(403)
      expect(r.calls).toEqual([])
      expect(r.res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    }
  })
})

describe('default (any origin)', () => {
  it('allows every origin and answers with *', async () => {
    const open: HandlerEnv = {}
    const r = await call('/cancel', { method: 'POST', body: JSON.stringify({ id }), origin: 'https://anything.example' }, open)
    expect(r.res.status).toBe(200)
    expect(r.res.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect((await call('/cancel', { method: 'POST', body: JSON.stringify({ id }), origin: null }, open)).res.status).toBe(200)
  })
})

describe('rate limit', () => {
  it('answers 429 after the limit', async () => {
    const limiter = new RateLimiter(2, 60_000)
    const run = () => call('/cancel', { method: 'POST', body: JSON.stringify({ id }) }, env, limiter).then((r) => r.res.status)
    expect([await run(), await run(), await run()]).toEqual([200, 200, 429])
  })
})

describe('sendEmptyPush', () => {
  it('posts an empty body with VAPID, TTL and urgency headers and reports the outcome', async () => {
    const keys = await generateVapidKeys()
    const auth = await vapidAuthorization(sub.endpoint, { ...keys, subject: 'mailto:me@example.invalid' }, 100)
    let seen: { url: string; init: RequestInit } | undefined
    const fake = (async (url: string, init: RequestInit) => { seen = { url, init }; return new Response(null, { status: 410 }) }) as unknown as typeof fetch
    const r = await sendEmptyPush(sub, auth, fake)
    expect(r).toEqual({ status: 410, outcome: 'gone' })
    expect(seen?.url).toBe(sub.endpoint)
    expect(seen?.init.method).toBe('POST')
    expect(seen?.init.body).toBeUndefined()
    const h = seen?.init.headers as Record<string, string>
    expect(h.Authorization).toMatch(/^vapid t=.+,k=/)
    expect(h.TTL).toBe('600')
    expect(h.Urgency).toBe('high')
  })
})
