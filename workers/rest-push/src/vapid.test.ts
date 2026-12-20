import { describe, expect, it } from 'vitest'
import { audienceOf, b64uDecode, b64uEncode, buildVapidJwt, generateVapidKeys, JWT_LIFETIME_SEC, vapidAuthorization, type VapidConfig } from './vapid'

async function newConfig(): Promise<{ cfg: VapidConfig; publicKey: CryptoKey }> {
  const keys = await generateVapidKeys()
  const publicKey = await crypto.subtle.importKey('raw', b64uDecode(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify'])
  return { cfg: { ...keys, subject: 'mailto:owner@example.invalid' }, publicKey }
}
const json = (s: string) => JSON.parse(new TextDecoder().decode(b64uDecode(s)))

describe('base64url', () => {
  it('round-trips and uses the URL alphabet without padding', () => {
    const bytes = new Uint8Array([251, 255, 254, 0, 1, 2, 3])
    const s = b64uEncode(bytes)
    expect(s).not.toMatch(/[+/=]/)
    expect([...b64uDecode(s)]).toEqual([...bytes])
  })
})

describe('generateVapidKeys', () => {
  it('makes a 65-byte public point and a 32-byte private scalar, different each time', async () => {
    const a = await generateVapidKeys(), b = await generateVapidKeys()
    expect(b64uDecode(a.publicKey).length).toBe(65)
    expect(b64uDecode(a.publicKey)[0]).toBe(4)
    expect(b64uDecode(a.privateKey).length).toBe(32)
    expect(a.privateKey).not.toBe(b.privateKey)
  })
})

describe('VAPID JWT', () => {
  const endpoint = 'https://web.push.apple.com/QAbc/def?x=1'
  it('has the right header and claims', async () => {
    const { cfg } = await newConfig()
    const jwt = await buildVapidJwt(endpoint, cfg, 1_000_000)
    const [h, c] = jwt.split('.')
    expect(json(h!)).toEqual({ typ: 'JWT', alg: 'ES256' })
    expect(json(c!)).toEqual({ aud: 'https://web.push.apple.com', exp: 1_000_000 + JWT_LIFETIME_SEC, sub: 'mailto:owner@example.invalid' })
    expect(JWT_LIFETIME_SEC).toBeLessThanOrEqual(12 * 3600)
  })
  it('carries a raw 64-byte ES256 signature that verifies with the public key', async () => {
    const { cfg, publicKey } = await newConfig()
    const jwt = await buildVapidJwt(endpoint, cfg, 5)
    const [h, c, s] = jwt.split('.')
    const sig = b64uDecode(s!)
    expect(sig.length).toBe(64)
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, sig, new TextEncoder().encode(`${h}.${c}`))
    expect(ok).toBe(true)
  })
  it('builds the Authorization header', async () => {
    const { cfg } = await newConfig()
    const h = await vapidAuthorization(endpoint, cfg, 5)
    expect(h).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+,k=/)
    expect(h.endsWith(`,k=${cfg.publicKey}`)).toBe(true)
  })
  it('rejects a malformed public key', async () => {
    const { cfg } = await newConfig()
    await expect(buildVapidJwt(endpoint, { ...cfg, publicKey: 'AAAA' }, 5)).rejects.toThrow()
  })
  it('audience is the origin only', () => {
    expect(audienceOf('https://fcm.googleapis.com/fcm/send/abc')).toBe('https://fcm.googleapis.com')
  })
})
