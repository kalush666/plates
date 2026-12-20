import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { db, getSettings } from '../db/schema'
import { restPushActive, restPushUrl } from '../domain/restPush'
import { syncRest } from './restPushClient'

/** Mirrors the draft's rest end time to the optional push Worker. Renders nothing; does nothing (no network) unless the feature is on. */
export function RestPushSync() {
  const settings = useLiveQuery(getSettings)
  const endsAt = useLiveQuery(async () => (await db.draft.get('current'))?.restEndsAt ?? null)
  const url = restPushActive(settings?.restPush) ? restPushUrl(settings?.restPush) : null
  useEffect(() => {
    if (url && endsAt !== undefined) void syncRest(url, endsAt ?? undefined)
  }, [url, endsAt])
  return null
}
