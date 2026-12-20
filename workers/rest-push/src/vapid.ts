/** VAPID (RFC 8292) for Web Push, with WebCrypto only. Pure: `now` is passed in. */

export const JWT_LIFETIME_SEC = 12 * 3600

export function b64uEncode(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64uDecode(s: string): Uint8Array {
  const std = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(std + '='.repeat((4 - (std.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

const utf8 = (s: string) => new TextEncoder().encode(s)

export interface VapidConfig {
  /** Uncompressed P-256 public key, base64url (65 bytes). */
  publicKey: string
  /** The private scalar `d`, base64url (32 bytes). */
  privateKey: string
  /** `mailto:` address or https URL. */
  subject: string
}

/** Origin of the push service ("aud" claim). */
export function audienceOf(endpoint: string): string { return new URL(endpoint).origin }

export async function importSigningKey(publicKey: string, privateKey: string): Promise<CryptoKey> {
  const pub = b64uDecode(publicKey)
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID public key must be a 65-byte uncompressed P-256 point')
  const jwk = { kty: 'EC', crv: 'P-256', d: privateKey, x: b64uEncode(pub.slice(1, 33)), y: b64uEncode(pub.slice(33, 65)), ext: true }
  return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
}

/** Signed ES256 JWT for one push service origin. exp is at most 12 hours away (the limit is 24 h). */
export async function buildVapidJwt(endpoint: string, cfg: VapidConfig, nowSec: number): Promise<string> {
  const header = b64uEncode(utf8(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const claims = b64uEncode(utf8(JSON.stringify({ aud: audienceOf(endpoint), exp: nowSec + JWT_LIFETIME_SEC, sub: cfg.subject })))
  const input = `${header}.${claims}`
  const key = await importSigningKey(cfg.publicKey, cfg.privateKey)
  // WebCrypto returns the raw r||s form that JWS ES256 wants.
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(input)))
  return `${input}.${b64uEncode(sig)}`
}

export async function vapidAuthorization(endpoint: string, cfg: VapidConfig, nowSec: number): Promise<string> {
  return `vapid t=${await buildVapidJwt(endpoint, cfg, nowSec)},k=${cfg.publicKey}`
}

/** A fresh P-256 key pair in the shape VapidConfig wants. The Worker makes one on first use and never shows the private half. */
export async function generateVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair
  const jwk = (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey
  const point = new Uint8Array(65)
  point[0] = 4
  point.set(b64uDecode(jwk.x as string), 1)
  point.set(b64uDecode(jwk.y as string), 33)
  return { publicKey: b64uEncode(point), privateKey: jwk.d as string }
}
