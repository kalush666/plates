import { describe, expect, it } from 'vitest'
import source from '../public/push-sw.js?raw'

type Listener = (e: unknown) => void

/** Runs the real push-sw.js against a fake service worker scope. */
function load(clients: { focus: () => unknown }[] = []) {
  const listeners: Record<string, Listener> = {}
  const shown: [string, NotificationOptions][] = []
  const opened: string[] = []
  const self = {
    addEventListener: (t: string, l: Listener) => { listeners[t] = l },
    registration: { showNotification: (t: string, o: NotificationOptions) => { shown.push([t, o]); return Promise.resolve() } },
    clients: { matchAll: () => Promise.resolve(clients), openWindow: (u: string) => { opened.push(u); return Promise.resolve() } },
  }
  new Function('self', source)(self)
  const run = async (type: string, extra: object = {}) => {
    const waits: Promise<unknown>[] = []
    await listeners[type]!({ waitUntil: (p: Promise<unknown>) => waits.push(p), ...extra })
    await Promise.all(waits)
  }
  return { run, shown, opened }
}

describe('push-sw.js', () => {
  it('always shows the rest notification, whatever the push carries', async () => {
    const { run, shown } = load()
    await run('push')
    await run('push', { data: { text: () => 'ignored' } })
    expect(shown).toHaveLength(2)
    for (const [title, o] of shown) {
      expect(title).toBe('Rest over')
      expect(o).toMatchObject({ body: 'Next set', tag: 'rest', renotify: true })
    }
  })
  it('click closes the notification and focuses an open window', async () => {
    let focused = 0
    const { run, opened } = load([{ focus: () => { focused++ } }])
    let closed = 0
    await run('notificationclick', { notification: { close: () => closed++ } })
    expect([closed, focused, opened.length]).toEqual([1, 1, 0])
  })
  it('click opens the app when no window is open', async () => {
    const { run, opened } = load([])
    await run('notificationclick', { notification: { close: () => undefined } })
    expect(opened).toEqual(['/'])
  })
})
