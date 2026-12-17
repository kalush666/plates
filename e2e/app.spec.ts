import { expect, test } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const fixture = (n: string) => fileURLToPath(new URL(`../fixtures/${n}`, import.meta.url))


test('log a workout and finish it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i }).first().click()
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
  await page.locator('.sheet .list button', { hasText: /bench press/i }).first().click()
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
