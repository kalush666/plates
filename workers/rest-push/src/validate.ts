/** Input validation. Pure: no Worker APIs, so it runs in Node tests. */

export const MIN_DELAY_SEC = 1
export const MAX_DELAY_SEC = 900
export const MAX_BODY_BYTES = 2048
export const MAX_ENDPOINT_LENGTH = 1024

export interface PushSubscriptionData {
  endpoint: string
  keys: { p256dh: string; auth: string }
}
export interface ScheduleRequest { id: string; subscription: PushSubscriptionData; delaySec: number }
export interface CancelRequest { id: string }

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

/** Random id made by the app (a UUID). Letters, digits, `-` and `_` only, so it is safe as a Durable Object name. */
const ID_RE = /^[A-Za-z0-9_-]{16,64}$/
const KEY_RE = /^[A-Za-z0-9_-]{8,200}$/

/** Hosts of the push services that browsers use. Anything else is refused so the Worker cannot be used to call arbitrary URLs. */
const EXACT_HOSTS = ['web.push.apple.com', 'fcm.googleapis.com', 'updates.push.services.mozilla.com']
const SUFFIX_HOSTS = ['.notify.windows.com']

/** True for an https URL (no credentials, default port) on a known push service host. */
export function isAllowedEndpoint(raw: unknown): boolean {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_ENDPOINT_LENGTH) return false
  let u: URL
  try { u = new URL(raw) } catch { return false }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false
  const host = u.hostname.toLowerCase()
  return EXACT_HOSTS.includes(host) || SUFFIX_HOSTS.some((s) => host.length > s.length && host.endsWith(s))
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function isTimerId(v: unknown): v is string { return typeof v === 'string' && ID_RE.test(v) }

function parseJson(text: string): Parsed<Record<string, unknown>> {
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return { ok: false, error: 'Request too large' }
  let v: unknown
  try { v = JSON.parse(text) } catch { return { ok: false, error: 'Body is not JSON' } }
  return isObj(v) ? { ok: true, value: v } : { ok: false, error: 'Body must be an object' }
}

export function parseSchedule(text: string): Parsed<ScheduleRequest> {
  const j = parseJson(text)
  if (!j.ok) return j
  const { id, subscription: sub, delaySec } = j.value
  if (!isTimerId(id)) return { ok: false, error: 'Bad id' }
  if (typeof delaySec !== 'number' || !Number.isInteger(delaySec) || delaySec < MIN_DELAY_SEC || delaySec > MAX_DELAY_SEC) {
    return { ok: false, error: `delaySec must be a whole number from ${MIN_DELAY_SEC} to ${MAX_DELAY_SEC}` }
  }
  if (!isObj(sub) || !isAllowedEndpoint(sub.endpoint)) return { ok: false, error: 'Endpoint is not a known push service' }
  const keys = sub.keys
  if (!isObj(keys) || typeof keys.p256dh !== 'string' || typeof keys.auth !== 'string' || !KEY_RE.test(keys.p256dh) || !KEY_RE.test(keys.auth)) {
    return { ok: false, error: 'Bad subscription keys' }
  }
  // Rebuild the object so no extra fields are stored.
  return { ok: true, value: { id, delaySec, subscription: { endpoint: sub.endpoint as string, keys: { p256dh: keys.p256dh, auth: keys.auth } } } }
}

export function parseCancel(text: string): Parsed<CancelRequest> {
  const j = parseJson(text)
  if (!j.ok) return j
  return isTimerId(j.value.id) ? { ok: true, value: { id: j.value.id } } : { ok: false, error: 'Bad id' }
}
