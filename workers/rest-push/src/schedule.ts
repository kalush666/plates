/** Scheduling math, push outcomes and rate limiting. Pure. */

export const PUSH_TTL_SEC = 600
export const MAX_ATTEMPTS = 3
export const RETRY_BASE_MS = 5000

export function alarmTime(nowMs: number, delaySec: number): number { return nowMs + delaySec * 1000 }

export type PushOutcome = 'delivered' | 'gone' | 'retry' | 'failed'

/** What a push service status code means for this schedule. */
export function classifyStatus(status: number): PushOutcome {
  if (status >= 200 && status < 300) return 'delivered'
  if (status === 404 || status === 410) return 'gone'
  if (status === 429 || status >= 500) return 'retry'
  return 'failed'
}

export type AfterPush = { done: true } | { done: false; retryAtMs: number }

/** After the `attempt`-th try (1 based): finished (delete the schedule) or try again later. Linear backoff. */
export function afterPush(outcome: PushOutcome, attempt: number, nowMs: number): AfterPush {
  if (outcome === 'retry' && attempt < MAX_ATTEMPTS) return { done: false, retryAtMs: nowMs + RETRY_BASE_MS * attempt }
  return { done: true }
}

/** Fixed-window counter per key. Lives in one isolate's memory, so it is a brake against bursts, not an exact quota. */
export class RateLimiter {
  private hits = new Map<string, { start: number; n: number }>()
  constructor(private limit: number, private windowMs: number, private maxKeys = 5000) {}

  allow(key: string, nowMs: number): boolean {
    const h = this.hits.get(key)
    if (!h || nowMs - h.start >= this.windowMs) {
      if (this.hits.size >= this.maxKeys) this.sweep(nowMs)
      this.hits.set(key, { start: nowMs, n: 1 })
      return true
    }
    h.n += 1
    return h.n <= this.limit
  }

  private sweep(nowMs: number) {
    for (const [k, h] of this.hits) if (nowMs - h.start >= this.windowMs) this.hits.delete(k)
    if (this.hits.size >= this.maxKeys) this.hits.clear()
  }
}
