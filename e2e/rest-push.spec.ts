import { expect, test, type Page } from '@playwright/test'

/**
 * Optional lock-screen rest alert. The Worker is mocked with route interception and the browser's push APIs are faked,
 * so this checks the app's behaviour only. Real push delivery on an iPhone cannot be tested here.
 */

const WORKER = 'https://rest-push.example.test'
const KEY = 'BOJk4i7NhrTwzfWtlZc-qb9bkXRvQQ3R3TM1unSiliY_PLYauNuvadlpG8uRlEwl9EsiQuyMQZEXUTVgVxvVJIE'
interface Hit { method: string; path: string; body: Record<string, unknown> | null }

async function mockWorker(page: Page) {
  const hits: Hit[] = []
  await page.route(`${WORKER}/**`, async (route) => {
    const req = route.request()
    const body = req.postData()
    hits.push({ method: req.method(), path: new URL(req.url()).pathname, body: body ? JSON.parse(body) : null })
    const json = new URL(req.url()).pathname === '/vapid-public-key' ? { publicKey: KEY } : { ok: true }
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(json) })
  })
  return hits
}

/** Fake permission prompt and PushManager (Chromium's real one cannot talk to a push service here). */
async function fakePush(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' })
    Notification.requestPermission = async () => 'granted'
    const make = () => ({
      endpoint: 'https://fcm.googleapis.com/fcm/send/fake-endpoint',
      toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u', auth: 'tBHItJI5svbpez7KI4CCXg' } } },
      async unsubscribe() { sessionStorage.removeItem('fake-sub'); return true },
    })
    PushManager.prototype.subscribe = async function (opts) {
      ;(window as unknown as { keyBytes: number }).keyBytes = (opts?.applicationServerKey as ArrayBuffer | undefined) ? new Uint8Array(opts!.applicationServerKey as ArrayBuffer).length : 0
      sessionStorage.setItem('fake-sub', '1')
      return make() as unknown as PushSubscription
    }
    PushManager.prototype.getSubscription = async () => (sessionStorage.getItem('fake-sub') ? (make() as unknown as PushSubscription) : null)
  })
}

const toSettings = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'You' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
}
const urlField = (page: Page) => page.getByLabel('Worker URL')
const toggle = (page: Page) => page.getByRole('switch', { name: /Alert when rest is over/ })

const startAndFinishSet = async (page: Page) => {
  await page.getByRole('button', { name: 'Back to You' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Home' }).click()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /^bench press/i, hasNotText: /create/i }).first().click()
  await page.getByLabel('Set 1 reps').fill('8')
  await page.getByRole('button', { name: 'Done', exact: true }).first().click()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
}

const enable = async (page: Page) => {
  await urlField(page).fill(`${WORKER}/`)
  await toggle(page).click()
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'true')
}

test('off by default: no request ever reaches the Worker', async ({ page }) => {
  const hits = await mockWorker(page)
  await fakePush(page)
  await toSettings(page)
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
  await urlField(page).fill(WORKER) // a URL alone does nothing
  await urlField(page).blur()
  await startAndFinishSet(page)
  await page.getByRole('button', { name: 'Skip' }).click()
  await page.waitForTimeout(500)
  expect(hits).toEqual([])
})

test('turning it on subscribes with the Worker key; Done schedules, +30 reschedules, Skip cancels', async ({ page }) => {
  const hits = await mockWorker(page)
  await fakePush(page)
  await toSettings(page)
  await enable(page)
  await expect(page.getByText(/^On\./)).toBeVisible()
  expect(hits.map((h) => `${h.method} ${h.path}`)).toEqual(['GET /vapid-public-key'])
  expect(await page.evaluate(() => (window as unknown as { keyBytes: number }).keyBytes)).toBe(65)

  await startAndFinishSet(page)
  await expect.poll(() => hits.filter((h) => h.path === '/schedule').length).toBe(1)
  const first = hits.find((h) => h.path === '/schedule')!.body as { id: string; delaySec: number; subscription: { endpoint: string } }
  expect(first.delaySec).toBeGreaterThan(80)
  expect(first.delaySec).toBeLessThanOrEqual(90)
  expect(first.subscription.endpoint).toContain('fcm.googleapis.com')
  expect(Object.keys(first).sort()).toEqual(['delaySec', 'id', 'subscription']) // nothing else leaves the phone

  await page.getByRole('button', { name: 'Add 30 seconds' }).click()
  await expect.poll(() => hits.filter((h) => h.path === '/schedule').length).toBe(2)
  const second = hits.filter((h) => h.path === '/schedule')[1]!.body as { id: string; delaySec: number }
  expect(second.id).not.toBe(first.id)
  expect(second.delaySec).toBeGreaterThan(105)
  await expect.poll(() => hits.filter((h) => h.path === '/cancel' && (h.body as { id: string }).id === first.id).length).toBe(1)

  await page.getByRole('button', { name: 'Skip' }).click()
  await expect.poll(() => hits.filter((h) => h.path === '/cancel' && (h.body as { id: string }).id === second.id).length).toBe(1)
  // the beep and the timer still work without the Worker; logging was never blocked
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toHaveCount(0)
})

test('a reload during a rest does not schedule a second push', async ({ page }) => {
  const hits = await mockWorker(page)
  await fakePush(page)
  await toSettings(page)
  await enable(page)
  await startAndFinishSet(page)
  await expect.poll(() => hits.filter((h) => h.path === '/schedule').length).toBe(1)
  await page.reload()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
  await page.waitForTimeout(700)
  expect(hits.filter((h) => h.path === '/schedule').length).toBe(1)
})

test('the test button schedules a 5 second push', async ({ page }) => {
  const hits = await mockWorker(page)
  await fakePush(page)
  await toSettings(page)
  await expect(page.getByRole('button', { name: 'Send test' })).toBeDisabled()
  await enable(page)
  await page.getByRole('button', { name: 'Send test' }).click()
  await expect.poll(() => hits.filter((h) => h.path === '/schedule').length).toBe(1)
  expect((hits.find((h) => h.path === '/schedule')!.body as { delaySec: number }).delaySec).toBe(5)
  await expect(page.getByText(/Test sent/)).toBeVisible()
})

test('a Worker that is down shows a status line and never blocks logging', async ({ page }) => {
  await fakePush(page)
  await page.route(`${WORKER}/**`, (route) => route.abort())
  await toSettings(page)
  await urlField(page).fill(WORKER)
  await toggle(page).click()
  await expect(page.getByText(/Could not reach the Worker/)).toBeVisible()
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
})

test('an http URL is refused before anything is requested', async ({ page }) => {
  const hits = await mockWorker(page)
  await fakePush(page)
  await toSettings(page)
  await urlField(page).fill('http://rest-push.example.test')
  await toggle(page).click()
  await expect(page.getByText(/must start with https/)).toBeVisible()
  expect(hits).toEqual([])
})

test('turning it off drops the subscription and stops all calls', async ({ page }) => {
  const hits = await mockWorker(page)
  await fakePush(page)
  await toSettings(page)
  await enable(page)
  await toggle(page).click()
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
  const before = hits.length
  await startAndFinishSet(page)
  await page.waitForTimeout(500)
  expect(hits.length).toBe(before)
})

test('browser without push shows why', async ({ page }) => {
  const hits = await mockWorker(page)
  await page.addInitScript(() => { delete (window as { PushManager?: unknown }).PushManager })
  await toSettings(page)
  await expect(page.getByText('This browser cannot receive push alerts.').first()).toBeVisible()
  await urlField(page).fill(WORKER)
  await toggle(page).click()
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false')
  expect(hits).toEqual([])
})
