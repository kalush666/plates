/** Quick actions that a URL hash can trigger. Used by iOS Shortcuts and Home Screen bookmarks. */
export type LinkAction =
  | { kind: 'start' }
  | { kind: 'today' }
  | { kind: 'rest-day' }
  | { kind: 'routine'; id: string }

/** Parses `#/start`, `#start`, `#/rest-day`, `#/today` and `#/routine/<id>` (case and trailing slash do not matter). Anything else is not ours. */
export function parseLink(hash: string): LinkAction | undefined {
  const path = hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  const [cmd, ...rest] = path.split('/')
  switch (cmd.toLowerCase()) {
    case 'start': return rest.length ? undefined : { kind: 'start' }
    case 'today': return rest.length ? undefined : { kind: 'today' }
    case 'rest-day': return rest.length ? undefined : { kind: 'rest-day' }
    case 'routine': {
      if (rest.length !== 1 || !rest[0]) return undefined
      try { return { kind: 'routine', id: decodeURIComponent(rest[0]) } } catch { return undefined }
    }
    default: return undefined
  }
}

/** The hash for an action; the inverse of `parseLink`. */
export function linkHash(a: LinkAction): string {
  return a.kind === 'routine' ? `#/routine/${encodeURIComponent(a.id)}` : `#/${a.kind}`
}
