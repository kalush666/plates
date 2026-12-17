import { describe, expect, it } from 'vitest'
import { linkHash, parseLink } from './links'

describe('parseLink', () => {
  it('reads the quick actions', () => {
    expect(parseLink('#/start')).toEqual({ kind: 'start' })
    expect(parseLink('#start')).toEqual({ kind: 'start' })
    expect(parseLink('#/Rest-Day/')).toEqual({ kind: 'rest-day' })
    expect(parseLink('#/today')).toEqual({ kind: 'today' })
    expect(parseLink('#/routine/abc-123')).toEqual({ kind: 'routine', id: 'abc-123' })
    expect(parseLink('#/routine/a%20b')).toEqual({ kind: 'routine', id: 'a b' })
  })
  it('ignores anything else', () => {
    for (const h of ['', '#', '#/', '#/nope', '#/start/now', '#/routine', '#/routine/', '#/routine/a/b', '#/routine/%E0%A4%A']) {
      expect(parseLink(h), h).toBeUndefined()
    }
  })
  it('round-trips', () => {
    for (const a of [{ kind: 'start' }, { kind: 'today' }, { kind: 'rest-day' }, { kind: 'routine', id: 'x y/z' }] as const) expect(parseLink(linkHash(a))).toEqual(a)
  })
})
