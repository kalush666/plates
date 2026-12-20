import { classifyStatus, PUSH_TTL_SEC, type PushOutcome } from './schedule'
import type { PushSubscriptionData } from './validate'

/**
 * Sends an EMPTY Web Push (no payload, so no encryption is needed). The app's service worker shows the notification itself.
 * `authorization` is the `vapid t=...,k=...` header for this endpoint. `fetchFn` is injected so tests can stand in for the push service.
 */
export async function sendEmptyPush(
  sub: PushSubscriptionData, authorization: string, fetchFn: typeof fetch = fetch,
): Promise<{ status: number; outcome: PushOutcome }> {
  const res = await fetchFn(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      TTL: String(PUSH_TTL_SEC),
      Urgency: 'high',
    },
  })
  // Drain the body so the connection is released.
  await res.arrayBuffer().catch(() => undefined)
  return { status: res.status, outcome: classifyStatus(res.status) }
}
