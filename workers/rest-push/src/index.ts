import { handleRequest, LIMIT_PER_MINUTE, type HandlerEnv, type TimerStore } from './handler'
import { sendEmptyPush } from './push'
import { afterPush, alarmTime, RateLimiter } from './schedule'
import type { PushSubscriptionData } from './validate'
import { generateVapidKeys, vapidAuthorization, type VapidConfig } from './vapid'

/** Thin Cloudflare glue: routing lives in handler.ts, push in push.ts, the maths in schedule.ts, keys in vapid.ts. */

interface Env extends HandlerEnv {
  TIMER: DurableObjectNamespace
  KEYS: DurableObjectNamespace
}

const limiter = new RateLimiter(LIMIT_PER_MINUTE, 60_000)
const keysStub = (env: Env) => env.KEYS.get(env.KEYS.idFromName('vapid'))

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const timers: TimerStore = {
      async set(id, sub, delaySec, subject) {
        await env.TIMER.get(env.TIMER.idFromName(id)).fetch('https://timer/set', { method: 'POST', body: JSON.stringify({ sub, delaySec, subject }) })
      },
      async cancel(id) {
        await env.TIMER.get(env.TIMER.idFromName(id)).fetch('https://timer/cancel', { method: 'POST' })
      },
      async publicKey() {
        return (await keysStub(env).fetch('https://keys/public')).text()
      },
    }
    return handleRequest(req, env, timers, limiter, Date.now())
  },
}

/**
 * The Worker's own VAPID key pair, made on first use and kept in this object's storage. The private key never leaves
 * it: other code only gets the public key and finished `Authorization` headers.
 */
export class VapidKeys {
  private keys: Promise<{ publicKey: string; privateKey: string }> | undefined
  constructor(private state: DurableObjectState) {}

  private load() {
    // blockConcurrencyWhile makes two first requests share one key pair.
    this.keys ??= this.state.blockConcurrencyWhile(async () => {
      const saved = await this.state.storage.get<{ publicKey: string; privateKey: string }>('keys')
      if (saved) return saved
      const fresh = await generateVapidKeys()
      await this.state.storage.put('keys', fresh)
      return fresh
    })
    return this.keys
  }

  async fetch(req: Request): Promise<Response> {
    const { publicKey, privateKey } = await this.load()
    const path = new URL(req.url).pathname
    if (path === '/auth') {
      const { endpoint, subject, nowSec } = (await req.json()) as { endpoint: string; subject: string; nowSec: number }
      const cfg: VapidConfig = { publicKey, privateKey, subject }
      return new Response(await vapidAuthorization(endpoint, cfg, nowSec))
    }
    return new Response(publicKey)
  }
}

/** One Durable Object per timer id: holds the subscription and one alarm. Nothing else is stored, and it is deleted after use. */
export class RestTimer {
  constructor(private state: DurableObjectState, private env: Env) {}

  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname
    if (path === '/set') {
      const { sub, delaySec, subject } = (await req.json()) as { sub: PushSubscriptionData; delaySec: number; subject: string }
      await this.state.storage.put({ sub, subject, attempt: 0 })
      await this.state.storage.setAlarm(alarmTime(Date.now(), delaySec)) // replaces an earlier alarm
    } else if (path === '/cancel') {
      await this.clear()
    }
    return new Response('ok')
  }

  async alarm(): Promise<void> {
    const sub = await this.state.storage.get<PushSubscriptionData>('sub')
    if (!sub) return
    const subject = (await this.state.storage.get<string>('subject')) ?? ''
    const attempt = ((await this.state.storage.get<number>('attempt')) ?? 0) + 1
    let outcome: Awaited<ReturnType<typeof sendEmptyPush>>['outcome'] = 'retry'
    try {
      const auth = await (await keysStub(this.env).fetch('https://keys/auth', {
        method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint, subject, nowSec: Math.floor(Date.now() / 1000) }),
      })).text()
      outcome = (await sendEmptyPush(sub, auth)).outcome
    } catch {
      outcome = 'retry' // network error: try again, then give up
    }
    const next = afterPush(outcome, attempt, Date.now())
    if (next.done) return this.clear() // delivered, gone (404/410), or not worth retrying
    await this.state.storage.put('attempt', attempt)
    await this.state.storage.setAlarm(next.retryAtMs)
  }

  private async clear() {
    await this.state.storage.deleteAlarm()
    await this.state.storage.deleteAll()
  }
}
