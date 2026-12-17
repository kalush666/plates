import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixture = (n: string) => fileURLToPath(new URL(`../fixtures/${n}`, import.meta.url))


test('log a workout and finish it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await page.getByRole('button', { name: 'Done', exact: true }).first().click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText(/XP/).first()).toBeVisible()
})

test('reload resumes the draft', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByLabel('Workout name').fill('Leg day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  // The field is driven by the saved draft, so this passes only once the write has landed.
  await expect(page.getByLabel('Workout name')).toHaveValue('Leg day')
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveCount(1)
  await page.reload()
  await expect(page.getByLabel('Workout name')).toHaveValue('Leg day')
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveCount(1)
})

test('import a Strong fixture, and re-importing adds nothing', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'You' }).click()
  await page.getByRole('button', { name: 'Data' }).click()
  const pick = async () => {
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: /Import from Strong or Hevy/ }).click()
    await (await chooser).setFiles(fixture('strong-sample.csv'))
  }
  await pick()
  await expect(page.getByRole('heading', { name: 'Import' })).toBeVisible()
  await page.getByRole('button', { name: /^Import \d+ workouts/ }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await pick()
  await expect(page.getByRole('button', { name: 'Nothing new to import' })).toBeDisabled()
})

test('create a routine, then start it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Workouts' }).click()
  await page.getByRole('button', { name: 'Create routine' }).click()
  await page.getByLabel('Routine name').fill('Push day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await expect(page.getByLabel('Sets')).toHaveValue('3')
  await page.getByRole('button', { name: 'Back to Workouts' }).click()
  await expect(page.getByText('Push day')).toBeVisible()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByLabel('Workout name')).toHaveValue('Push day')
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toHaveCount(3)
})

test('mark today as a rest day: streak flame counts it, and it can be removed', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: '0 day streak' })).toBeVisible()
  await page.getByRole('button', { name: 'Mark as rest day' }).click()
  await expect(page.getByText('Counts toward your streak.')).toBeVisible()
  await expect(page.getByRole('img', { name: '1 day streak' })).toBeVisible()
  await page.getByRole('button', { name: 'Remove rest day' }).click()
  await expect(page.getByRole('img', { name: '0 day streak' })).toBeVisible()
})

test('schedule a routine for today and start it from Home', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Workouts' }).click()
  await page.getByRole('button', { name: 'Create routine' }).click()
  await page.getByLabel('Routine name').fill('Legs')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('squat')
  await page.locator('.sheet .list button', { hasText: /squat/i, hasNotText: /create/i }).first().click()
  await expect(page.getByLabel('Sets')).toHaveValue('3')
  await page.getByRole('button', { name: 'Back to Workouts' }).click()
  const dow = new Date().getDay()
  await page.getByLabel(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dow]).selectOption({ label: 'Legs' })
  await page.getByRole('button', { name: 'Home' }).click()
  await page.getByRole('button', { name: 'Start Legs' }).click()
  await expect(page.getByLabel('Workout name')).toHaveValue('Legs')
})

test('choosing a routine on a future day plans it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Workouts' }).click()
  await page.getByRole('button', { name: 'Create routine' }).click()
  await page.getByLabel('Routine name').fill('Pull day')
  await page.getByRole('button', { name: 'Back to Workouts' }).click()
  await page.getByRole('button', { name: 'Home' }).click()
  await page.locator('.day.today + .day, .week .day.sel ~ .day').first().click()
  await page.getByRole('button', { name: 'Choose routine' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Pull day' }).click()
  await expect(page.locator('.daycard').getByText('Pull day')).toBeVisible()
})

test('finish a workout: day card shows muscles, and the logged set can be edited', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await page.getByRole('button', { name: 'Done', exact: true }).first().click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('img', { name: /Muscles worked: .*chest/ }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByLabel(/reps$/).fill('12')
  await page.getByLabel(/reps$/).blur()
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByLabel(/reps$/)).toHaveValue('12')
})

test('you tab shows the last two weeks', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'You' }).click()
  await expect(page.getByRole('heading', { name: 'Last two weeks' })).toBeVisible()
  await expect(page.locator('.mem')).toHaveCount(14)
})

test('build my plan creates routines and a schedule, and can be undone', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Workouts' }).click()
  await page.getByRole('button', { name: 'Build my plan' }).click()
  await page.getByRole('group', { name: 'Days per week' }).getByRole('button', { name: '4' }).click()
  await expect(page.getByText('Upper body A')).toBeVisible()
  await page.getByRole('button', { name: 'Create plan' }).click()
  await expect(page.getByText('Upper body A').first()).toBeVisible()
  await expect(page.getByLabel('Monday')).not.toHaveValue('')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Upper body A')).toHaveCount(0)
})

test('workout shows a running clock and keeps notes across a reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await expect(page.getByRole('timer', { name: 'Workout time' })).toHaveText(/^0:00:\d\d$/)
  await page.getByLabel('Workout notes').fill('Felt strong')
  await expect(page.getByLabel('Workout notes')).toHaveValue('Felt strong')
  // Reload only once the write has reached IndexedDB.
  await expect.poll(() => page.evaluate(() => new Promise<string>((resolve) => {
    const open = indexedDB.open('plates')
    open.onsuccess = () => {
      const get = open.result.transaction('draft').objectStore('draft').get('current')
      get.onsuccess = () => { open.result.close(); resolve(get.result?.workout?.notes ?? '') }
    }
  }))).toBe('Felt strong')
  await page.reload()
  await expect(page.getByLabel('Workout notes')).toHaveValue('Felt strong')
})

test('picker: equipment filter narrows the list, recents show after a workout', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByLabel('Equipment').selectOption('kettlebell')
  await expect(page.getByRole('dialog').getByText('Kettlebell swing').first()).toBeVisible()
  await expect(page.getByRole('dialog').getByText('Bench press')).toHaveCount(0)
  await page.getByLabel('Equipment').selectOption('')
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await page.getByRole('button', { name: 'Done', exact: true }).first().click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await expect(page.getByRole('dialog').getByText('Recent')).toBeVisible()
})

test('library: a large catalogue is searchable, with icons, and credits are listed', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('pallof')
  const row = page.locator('.sheet .list button', { hasText: /pallof press/i, hasNotText: /create/i }).first()
  await expect(row).toBeVisible()
  await expect(row.locator('.thumb')).toBeVisible()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await expect(page.locator('.sheet .thumb img').first()).toBeVisible() // a licensed photo
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Discard workout' }).click()
  await page.getByRole('button', { name: 'You' }).click()
  await page.getByRole('button', { name: 'Credits' }).click()
  await expect(page.getByText('free-exercise-db').first()).toBeVisible()
  await expect(page.getByText('Everkinetic').first()).toBeVisible()
})

test('workout: type weight and reps, and copy the previous session with one tap', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await page.getByLabel('Set 1 weight (kg)').fill('62.5')
  await page.getByLabel('Set 1 reps').fill('7')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await page.getByLabel('Set 1 weight (kg)').fill('0')
  await page.getByRole('button', { name: /Copy previous: 62.5 kg for 7/ }).click()
  await expect(page.getByLabel('Set 1 weight (kg)')).toHaveValue('62.5')
  await expect(page.getByLabel('Set 1 reps')).toHaveValue('7')
})

const addBench = async (page: import('@playwright/test').Page) => {
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
}

test('new weighted set shows an empty weight box and a 0 kg set earns no set XP', async ({ page }) => {
  await page.goto('/')
  await addBench(page)
  const w = page.getByLabel('Set 1 weight (kg)')
  await expect(w).toHaveValue('')
  await expect(w).toHaveAttribute('placeholder', 'kg')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByText('+50', { exact: true })).toBeVisible() // workout bonus only
  await expect(page.getByLabel('Workout totals')).toContainText('Sets')
  await expect(page.getByLabel('Workout totals')).toContainText('Volume')
})

test('very large typed values are clamped and the box shows the clamped number', async ({ page }) => {
  await page.goto('/')
  await addBench(page)
  await page.getByLabel('Set 1 weight (kg)').fill('99999.5')
  await page.getByLabel('Set 1 reps').fill('123456')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByLabel('Set 1 weight (kg)')).toHaveValue('1000')
  await expect(page.getByLabel('Set 1 reps')).toHaveValue('999')
})

test('workout controls have 44px hit areas', async ({ page }) => {
  await page.goto('/')
  await addBench(page)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  for (const loc of [
    page.getByRole('button', { name: 'More' }), page.getByRole('button', { name: 'Finish' }), page.getByLabel('Workout name'),
    page.getByRole('button', { name: /^Remove set 1/ }), page.getByRole('button', { name: /^Set 1\. Tap/ }),
    page.getByRole('button', { name: 'Subtract 30 seconds' }), page.getByRole('button', { name: 'Add 30 seconds' }), page.getByRole('button', { name: 'Skip' }),
  ]) {
    const b = (await loc.boundingBox())!
    expect(b.width).toBeGreaterThanOrEqual(43.5)
    expect(b.height).toBeGreaterThanOrEqual(43.5)
  }
})

test('routine Copy and Delete live in a menu; the undo bar clears on tab change', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Workouts' }).click()
  await page.getByRole('button', { name: 'Create routine' }).click()
  await page.getByLabel('Routine name').fill('Menu test')
  await page.getByRole('button', { name: 'Back to Workouts' }).click()
  await expect(page.getByRole('button', { name: 'Copy', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'More actions for Menu test' }).click()
  await page.getByRole('menuitem', { name: 'Delete' }).click()
  await expect(page.getByRole('status')).toContainText('Routine deleted')
  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByRole('status')).toHaveText('')
})

test('a brand new user sees a starting badge, and Progress has an empty state', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('img', { name: /^New/ })).toBeVisible()
  await page.getByRole('button', { name: 'Progress' }).click()
  await expect(page.getByLabel('No data yet')).toBeVisible()
})

test('settings: lb display converts and keeps weights in kg', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'You' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'lb', exact: true }).click()
  await expect(page.getByRole('button', { name: 'lb', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Default rest time').selectOption('120')
  await page.getByRole('button', { name: 'Back to You' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Home' }).click()
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
  await page.getByLabel('Set 1 weight (lb)').fill('135')
  await page.getByLabel('Set 1 reps').fill('5')
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  // Rest uses the new default (2:00).
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toContainText(/1:5\d|2:00/)
  await page.reload()
  await expect(page.getByLabel('Set 1 weight (lb)')).toHaveValue('135')
  await page.getByRole('button', { name: 'Finish' }).click()
  await expect(page.getByRole('heading', { name: 'Workout saved' })).toBeVisible()
  // Volume 135 x 5 = 675 lb, shown in lb.
  await expect(page.getByText(/675 lb/)).toBeVisible()
  const stored = await page.evaluate(async () => {
    const req = indexedDB.open('plates')
    const db: IDBDatabase = await new Promise((res) => { req.onsuccess = () => res(req.result) })
    const rows: { weightKg: number }[] = await new Promise((res) => { const r = db.transaction('sets').objectStore('sets').getAll(); r.onsuccess = () => res(r.result) })
    return rows[0].weightKg
  })
  expect(stored).toBeCloseTo(61.235, 2)
})

test('exercise history: sessions, records, from the workout and from Progress', async ({ page }) => {
  await page.goto('/')
  const logBench = async (w: string, reps: string) => {
    await addBench(page)
    await page.getByLabel('Set 1 weight (kg)').fill(w)
    await page.getByLabel('Set 1 reps').fill(reps)
    await page.getByRole('button', { name: 'Done', exact: true }).click()
  }
  await logBench('60', '8')
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await logBench('65', '5')
  await page.getByRole('button', { name: 'History' }).click()
  const dialog = page.getByRole('dialog', { name: /Bench press history/i })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('60 × 8')).toBeVisible()
  await expect(dialog.getByLabel('Records')).toContainText('Heaviest')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Progress' }).click()
  await page.getByRole('button', { name: 'History' }).click()
  const d2 = page.getByRole('dialog', { name: /history/i })
  await expect(d2.getByText('65 × 5')).toBeVisible()
  await expect(d2.getByText('60 × 8')).toBeVisible()
})

test('plate calculator: plates per side from the set weight, and the bar is editable in Settings', async ({ page }) => {
  await page.goto('/')
  await addBench(page)
  await page.getByLabel('Set 1 weight (kg)').fill('82.5')
  await page.getByRole('button', { name: 'Plates' }).click()
  const dialog = page.getByRole('dialog', { name: 'Plate calculator' })
  await expect(dialog.getByLabel(/Total weight/)).toHaveValue('82.5')
  await expect(dialog).toContainText('Each side: 1 × 25, 1 × 5, 1 × 1.25')
  await dialog.getByLabel(/Total weight/).fill('15')
  await expect(dialog).toContainText('lighter than the 20 kg bar')
  await dialog.getByLabel(/Total weight/).fill('100')
  await expect(dialog).toContainText('Each side: 1 × 25, 1 × 15')
  await page.keyboard.press('Escape')
  // Settings: a 15 kg bar and no 15 kg plates.
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Discard workout' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'You' }).click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByLabel('Bar weight (kg)').fill('15')
  await page.getByRole('group', { name: 'Plates you have' }).getByRole('button', { name: '15', exact: true }).click()
  await page.getByRole('button', { name: 'Back to You' }).click()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Home' }).click()
  await addBench(page)
  await page.getByLabel('Set 1 weight (kg)').fill('100')
  await page.getByRole('button', { name: 'Plates' }).click()
  await expect(page.getByRole('dialog')).toContainText('Each side: 2 × 20, 1 × 2.5')
})
