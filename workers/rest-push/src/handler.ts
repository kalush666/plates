import { RateLimiter } from './schedule'
import { parseCancel, parseSchedule, type PushSubscriptionData } from './validate'

/** HTTP layer. Pure apart from the injected timer store, so it is unit-tested without Cloudflare. */

export interface HandlerEnv {
  /** Optional. One exact https origin to accept calls from. Unset or "*" = any origin (the default). */
  ALLOWED_ORIGIN?: string
  /** Optional contact for the push services ("mailto:..." or https). Unset = this Worker's own URL. */
  VAPID_SUBJECT?: string
}

/** One timer per id, plus the Worker's own VAPID key. In production these are Durable Object stubs. */
export interface TimerStore {
  set(id: string, sub: PushSubscriptionData, delaySec: number, subject: string): Promise<void>
  cancel(id: string): Promise<void>
  publicKey(): Promise<string>
}

export const LIMIT_PER_MINUTE = 30

/** `null` when the deployment is usable, else why not. */
export function configProblem(env: HandlerEnv): string | null {
  const o = env.ALLOWED_ORIGIN
  if (o && o !== '*' && !/^https:\/\/[^/]+$/.test(o)) return 'ALLOWED_ORIGIN must be "*" or one https origin without a path'
  const s = env.VAPID_SUBJECT
  if (s && !/^(mailto:.+|https:\/\/.+)$/.test(s)) return 'VAPID_SUBJECT must be a mailto: address or an https URL'
  return null
}

const allowedOrigin = (env: HandlerEnv) => env.ALLOWED_ORIGIN || '*'
/** Contact sent to push services: the configured one, else this Worker's own origin. */
export const subjectFor = (env: HandlerEnv, reqUrl: string) => env.VAPID_SUBJECT || new URL(reqUrl).origin

function reply(env: HandlerEnv, origin: string | null, status: number, body: unknown, extra: HeadersInit = {}): Response {
  const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...extra })
  const allow = allowedOrigin(env)
  if (allow === '*' || (origin && origin === allow)) {
    headers.set('Access-Control-Allow-Origin', allow === '*' ? '*' : origin!)
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type')
    headers.set('Access-Control-Max-Age', '600')
  }
  return new Response(body === null ? null : JSON.stringify(body), { status, headers })
}

export async function handleRequest(
  req: Request, env: HandlerEnv, timers: TimerStore, limiter: RateLimiter, nowMs: number,
): Promise<Response> {
  const origin = req.headers.get('Origin')
  const url = new URL(req.url)
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const allow = allowedOrigin(env)
  const originOk = allow === '*' || origin === allow

  if (req.method === 'OPTIONS') return originOk ? reply(env, origin, 204, null) : reply(env, origin, 403, { error: 'Origin not allowed' })

  const problem = configProblem(env)
  if (req.method === 'GET' && path === '/health') return reply(env, origin, problem ? 503 : 200, problem ? { ok: false, error: problem } : { ok: true })
  if (req.method === 'GET' && path === '/vapid-public-key') {
    if (problem) return reply(env, origin, 503, { error: problem })
    if (!originOk) return reply(env, origin, 403, { error: 'Origin not allowed' })
    return reply(env, origin, 200, { publicKey: await timers.publicKey() })
  }
  if (req.method !== 'POST' || (path !== '/schedule' && path !== '/cancel')) return reply(env, origin, 404, { error: 'Not found' })

  if (problem) return reply(env, origin, 503, { error: problem })
  // CORS only stops browsers from reading the answer, so the Worker itself refuses other origins when one is set.
  if (!originOk) return reply(env, origin, 403, { error: 'Origin not allowed' })
  const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown'
  if (!limiter.allow(ip, nowMs)) return reply(env, origin, 429, { error: 'Too many requests' }, { 'Retry-After': '60' })
  const declared = Number(req.headers.get('Content-Length') ?? 0)
  if (declared > 2048) return reply(env, origin, 413, { error: 'Request too large' })

  const text = await req.text()
  if (path === '/schedule') {
    const p = parseSchedule(text)
    if (!p.ok) return reply(env, origin, p.error === 'Request too large' ? 413 : 400, { error: p.error })
    await timers.set(p.value.id, p.value.subscription, p.value.delaySec, subjectFor(env, req.url))
    return reply(env, origin, 200, { ok: true })
  }
  const p = parseCancel(text)
  if (!p.ok) return reply(env, origin, p.error === 'Request too large' ? 413 : 400, { error: p.error })
  await timers.cancel(p.value.id)
  return reply(env, origin, 200, { ok: true })
}
