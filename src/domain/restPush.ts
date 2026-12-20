import type { RestPushSettings } from './types'

/**
 * Optional lock-screen rest alert (Web Push through the owner's own Worker, see workers/rest-push). Pure helpers only.
 * The app makes no network call unless `restPushActive` is true. Only a push subscription, a delay and a random id ever leave the phone.
 */

export const MAX_PUSH_DELAY_SEC = 900
export const TEST_DELAY_SEC = 5

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string }

/** The Worker URL as the app will call it: https only, no credentials, no query or fragment, no trailing slash. */
export function checkWorkerUrl(input: string): UrlCheck {
  const raw = input.trim()
  if (!raw) return { ok: false, reason: 'Enter the Worker URL.' }
  let u: URL
  try { u = new URL(raw) } catch { return { ok: false, reason: 'That is not a valid URL.' } }
  if (u.protocol !== 'https:') return { ok: false, reason: 'The Worker URL must start with https://' }
  if (u.username || u.password) return { ok: false, reason: 'Remove the user name and password from the URL.' }
  if (u.search || u.hash) return { ok: false, reason: 'Remove everything after the address (no ? or #).' }
  return { ok: true, url: (u.origin + u.pathname).replace(/\/+$/, '') }
}

/** Base64url to bytes. Throws on bad input (callers check `isVapidKey` first). */
export function base64UrlToBytes(s: string): Uint8Array {
  const std = s.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(std + '='.repeat((4 - (std.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/** A VAPID public key as the Worker serves it: base64url of a 65-byte uncompressed P-256 point (starts with 0x04). */
export function isVapidKey(s: string): boolean {
  if (!/^[A-Za-z0-9_-]{86,88}$/.test(s)) return false
  try { const b = base64UrlToBytes(s); return b.length === 65 && b[0] === 4 } catch { return false }
}

/** The normalised Worker URL, or null when none is set or it is invalid. */
export function restPushUrl(s: RestPushSettings | undefined): string | null {
  if (!s) return null
  const u = checkWorkerUrl(s.workerUrl)
  return u.ok ? u.url : null
}

/** True only when the owner switched it on and the URL is valid. Everything else means: no network at all. */
export function restPushActive(s: RestPushSettings | undefined): boolean {
  return !!s?.enabled && restPushUrl(s) !== null
}

export type PushSupport = 'ok' | 'unsupported' | 'needs-install'

/** Why push can or cannot work here. On iOS it needs iOS 16.4+ and the app opened from the Home Screen icon. */
export function pushSupport(env: { serviceWorker: boolean; pushManager: boolean; notification: boolean; standalone: boolean; ios: boolean }): PushSupport {
  if (env.pushManager && env.notification && env.serviceWorker) return 'ok'
  // iOS Safari tabs have no PushManager at all; the installed app does (iOS 16.4+).
  if (env.ios && !env.standalone) return 'needs-install'
  return 'unsupported'
}

/** Whole seconds to wait, or null when the rest is already over or longer than the Worker accepts (the in-app beep still works). */
export function pushDelaySec(endsAt: number, now: number): number | null {
  const sec = Math.ceil((endsAt - now) / 1000)
  return sec >= 1 && sec <= MAX_PUSH_DELAY_SEC ? sec : null
}

/** Id for one timer. The Worker accepts letters, digits, `-` and `_` (16 to 64). */
export function isTimerId(s: unknown): s is string { return typeof s === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(s) }

export interface Scheduled { id: string; endsAt: number }

export type PushAction = { kind: 'none' } | { kind: 'cancel'; id: string; network: boolean } | { kind: 'schedule'; replace?: string }

/**
 * What to do when the draft's rest end time is `endsAt` (undefined = no rest running) and `current` is what is already scheduled.
 * Same end time = nothing (a reload must not schedule twice). A cancel for a rest that has already ended needs no network call.
 */
export function planPush(current: Scheduled | null, endsAt: number | undefined, now: number): PushAction {
  const cancel = (c: Scheduled): PushAction => ({ kind: 'cancel', id: c.id, network: c.endsAt > now })
  if (endsAt === undefined) return current ? cancel(current) : { kind: 'none' }
  if (current && current.endsAt === endsAt) return { kind: 'none' }
  if (pushDelaySec(endsAt, now) === null) return current ? cancel(current) : { kind: 'none' }
  return { kind: 'schedule', ...(current ? { replace: current.id } : {}) }
}

/** Status lines for the Settings screen. */
export const PUSH_TEXT = {
  unsupported: 'This browser cannot receive push alerts.',
  needsInstall: 'Add Plates to the Home Screen and open it from there. iOS only allows push alerts for the installed app.',
  denied: 'Notifications are blocked. Allow them for Plates in the phone settings, then try again.',
  unreachable: 'Could not reach the Worker. Check the URL and your connection.',
  rejected: 'The Worker refused the request. Check the URL, and ALLOWED_ORIGIN if you set it.',
  badKey: 'The Worker did not return a valid key. Is the URL the Plates Worker?',
} as const
