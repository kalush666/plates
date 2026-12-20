import { useSyncExternalStore } from 'react'
import { saveSettings } from '../db/schema'
import {
  PUSH_TEXT, TEST_DELAY_SEC, base64UrlToBytes, isTimerId, isVapidKey, planPush, pushDelaySec, pushSupport,
  type PushSupport, type Scheduled,
} from '../domain/restPush'

/**
 * Lock-screen rest alert client (optional, see workers/rest-push). Nothing here runs a network call unless the owner turned the
 * feature on and set a Worker URL. Failures never throw to the caller: they become a small status line in Settings.
 * Only a push subscription, a delay and a random id are sent; never workout data.
 */

export type PushStatus = { kind: 'ok' | 'error'; text: string } | null
let status: PushStatus = null
const listeners = new Set<() => void>()
export const setPushStatus = (s: PushStatus) => setStatus(s)
const setStatus = (s: PushStatus) => { status = s; listeners.forEach((l) => l()) }
export const usePushStatus = (): PushStatus => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => status)

const STORE = 'plates.restPush.timer'

function readScheduled(): Scheduled | null {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Scheduled | null
    return v && isTimerId(v.id) && Number.isFinite(v.endsAt) ? v : null
  } catch { return null }
}
const writeScheduled = (s: Scheduled | null) => { try { if (s) localStorage.setItem(STORE, JSON.stringify(s)); else localStorage.removeItem(STORE) } catch { /* private mode */ } }

export function currentSupport(): PushSupport {
  const nav = navigator as Navigator & { standalone?: boolean }
  return pushSupport({
    serviceWorker: 'serviceWorker' in navigator,
    pushManager: typeof window.PushManager !== 'undefined',
    notification: typeof window.Notification !== 'undefined',
    standalone: nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true,
    ios: /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1),
  })
}

const supportText = (s: Exclude<PushSupport, 'ok'>) => (s === 'needs-install' ? PUSH_TEXT.needsInstall : PUSH_TEXT.unsupported)

async function registration(): Promise<ServiceWorkerRegistration | null> {
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 5000))
  return Promise.race([navigator.serviceWorker.ready, timeout])
}

async function subscription(): Promise<PushSubscription | null> {
  const reg = await registration()
  return reg ? reg.pushManager.getSubscription() : null
}

type Result = { ok: true; json: unknown } | { ok: false; reason: 'unreachable' | 'rejected' }

/** One call to the owner's Worker. `text/plain` keeps it a simple CORS request (no preflight), which also works with keepalive. */
async function call(base: string, path: string, body?: unknown, keepalive = false): Promise<Result> {
  const ctl = new AbortController()
  const timer = keepalive ? undefined : setTimeout(() => ctl.abort(), 10_000)
  try {
    const res = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST', keepalive, signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
      ...(body === undefined ? {} : { headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }),
    })
    if (!res.ok) return { ok: false, reason: 'rejected' }
    return { ok: true, json: await res.json().catch(() => null) }
  } catch { return { ok: false, reason: 'unreachable' } } finally { clearTimeout(timer) }
}
const failText = (r: { reason: 'unreachable' | 'rejected' }) => (r.reason === 'unreachable' ? PUSH_TEXT.unreachable : PUSH_TEXT.rejected)

const subJson = (s: PushSubscription) => { const j = s.toJSON(); return { endpoint: j.endpoint, keys: { p256dh: j.keys?.p256dh, auth: j.keys?.auth } } }

/** Turn the alert on. Must run straight from the toggle tap: iOS only shows the permission prompt from a user gesture. */
export async function enablePush(workerUrl: string): Promise<boolean> {
  const sup = currentSupport()
  if (sup !== 'ok') { setStatus({ kind: 'error', text: supportText(sup) }); return false }
  try {
    const perm = await Notification.requestPermission() // first: before any await, to stay inside the tap
    if (perm !== 'granted') { setStatus({ kind: 'error', text: PUSH_TEXT.denied }); return false }
    const r = await call(workerUrl, '/vapid-public-key')
    if (!r.ok) { setStatus({ kind: 'error', text: failText(r) }); return false }
    const key = (r.json as { publicKey?: unknown } | null)?.publicKey
    if (typeof key !== 'string' || !isVapidKey(key)) { setStatus({ kind: 'error', text: PUSH_TEXT.badKey }); return false }
    const reg = await registration()
    if (!reg) { setStatus({ kind: 'error', text: 'The app is not ready for push yet. Reload and try again.' }); return false }
    await (await reg.pushManager.getSubscription())?.unsubscribe() // an old subscription may belong to another key
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(key) as BufferSource })
    await saveSettings({ restPush: { enabled: true, workerUrl } })
    setStatus({ kind: 'ok', text: 'On. Send a test to check the lock screen.' })
    return true
  } catch (e) {
    setStatus({ kind: 'error', text: `Could not turn it on${e instanceof Error && e.message ? `: ${e.message}` : '.'}` })
    return false
  }
}

/** Turn it off: forget the timer, drop the subscription. No network call is needed (an unused schedule simply expires). */
export async function disablePush(workerUrl: string, current: boolean): Promise<void> {
  const sch = readScheduled()
  writeScheduled(null)
  if (current && sch && sch.endsAt > Date.now()) void call(workerUrl, '/cancel', { id: sch.id }, true)
  try { await (await subscription())?.unsubscribe() } catch { /* nothing to clean up */ }
  await saveSettings({ restPush: { enabled: false, workerUrl } })
  setStatus(null)
}

async function schedule(url: string, delaySec: number): Promise<{ id: string } | string> {
  const sub = await subscription()
  if (!sub) return 'No push subscription on this phone. Turn the switch off and on again.'
  const id = crypto.randomUUID()
  const r = await call(url, '/schedule', { id, subscription: subJson(sub), delaySec }, true)
  return r.ok ? { id } : failText(r)
}

export async function sendTest(url: string): Promise<void> {
  const r = await schedule(url, TEST_DELAY_SEC)
  setStatus(typeof r === 'string' ? { kind: 'error', text: r } : { kind: 'ok', text: `Test sent. Lock the phone: "Rest over" should arrive in about ${TEST_DELAY_SEC} seconds.` })
}

let chain: Promise<void> = Promise.resolve()

/** Keep the Worker in step with the draft's rest end time (undefined = no rest). Serialised so a cancel never overtakes a schedule. */
export function syncRest(url: string, endsAt: number | undefined): Promise<void> {
  chain = chain.then(() => doSync(url, endsAt)).catch(() => undefined)
  return chain
}

async function doSync(url: string, endsAt: number | undefined) {
  const now = Date.now()
  const cur = readScheduled()
  const action = planPush(cur, endsAt, now)
  if (action.kind === 'none') return
  if (action.kind === 'cancel') {
    writeScheduled(null)
    if (action.network) { const r = await call(url, '/cancel', { id: action.id }, true); if (!r.ok) setStatus({ kind: 'error', text: failText(r) }) }
    return
  }
  const sec = pushDelaySec(endsAt as number, now) as number
  const r = await schedule(url, sec)
  if (typeof r === 'string') {
    // The old schedule no longer matches the timer: drop it.
    if (cur && cur.endsAt > now) void call(url, '/cancel', { id: cur.id }, true)
    writeScheduled(null)
    setStatus({ kind: 'error', text: r })
    return
  }
  writeScheduled({ id: r.id, endsAt: endsAt as number })
  if (cur && action.replace && cur.endsAt > now) void call(url, '/cancel', { id: action.replace }, true)
  setStatus({ kind: 'ok', text: 'Last rest alert was scheduled.' })
}
