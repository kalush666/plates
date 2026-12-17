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
  await page.getByRole('button', { name: '‹ Workouts' }).click()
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
  await page.getByRole('button', { name: '‹ Workouts' }).click()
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
  await page.getByRole('button', { name: '‹ Workouts' }).click()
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
  await page.getByRole('group', { name: 'Filter by equipment' }).getByRole('button', { name: 'kettlebell' }).click()
  await expect(page.getByRole('dialog').getByText('Kettlebell swing').first()).toBeVisible()
  await expect(page.getByRole('dialog').getByText('Bench press')).toHaveCount(0)
  await page.getByRole('group', { name: 'Filter by equipment' }).getByRole('button', { name: 'All equipment' }).click()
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
  await page.getByRole('button', { name: 'Discard' }).click()
  await page.getByRole('button', { name: 'You' }).click()
  await page.getByRole('button', { name: 'Credits' }).click()
  await expect(page.getByText('free-exercise-db')).toBeVisible()
  await expect(page.getByText('Everkinetic').first()).toBeVisible()
})
