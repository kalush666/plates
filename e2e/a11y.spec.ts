import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

/**
 * Accessibility guard. axe (WCAG 2.x A/AA + best practice) on every screen in dark and light, plus hand-written checks axe
 * cannot do: 44px tap targets, no text under 12px, a visible focus style on every control, dialog behaviour,
 * reduced motion, and no sideways overflow at 320px with 200% text.
 */

const pickBench = async (page: Page) => {
  await page.getByPlaceholder(/search/i).fill('bench press')
  await page.locator('.sheet .list button', { hasText: /bench press/i, hasNotText: /create/i }).first().click()
}

async function axeClean(page: Page, where: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  const found = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
  expect(found, `axe on ${where}`).toEqual([])
}

/** Visible controls that are smaller than 44x44, text under 12px, and controls with no focus style. */
async function handChecks(page: Page, where: string) {
  await page.keyboard.press('Tab') // switch the page into keyboard modality so :focus-visible applies
  const issues = await page.evaluate(() => {
    const out: string[] = []
    const desc = (el: Element) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''}[${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24)}]`
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect(), cs = getComputedStyle(el)
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight
    }
    const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=menuitem]'
    for (const el of document.querySelectorAll(sel)) {
      if (!shown(el) || el.closest('.sr-only') || (el as HTMLButtonElement).disabled) continue
      const inlineLink = el.tagName === 'A' && el.closest('p')
      const r = el.getBoundingClientRect()
      if (el.closest('.weeks') && (r.left < 0 || r.right > innerWidth)) continue // a half-visible week page: focusing it would scroll the strip
      if (!inlineLink && (r.width < 43.5 || r.height < 43.5)) out.push(`tap ${Math.round(r.width)}x${Math.round(r.height)} ${desc(el)}`)
      ;(el as HTMLElement).focus()
      const cs = getComputedStyle(el)
      const ring = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0
      if (!ring && cs.boxShadow === 'none') out.push(`no focus style ${desc(el)}`)
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement
      if (!el || !n.textContent?.trim() || !shown(el) || el.closest('.sr-only, canvas, .uplot')) continue
      const px = parseFloat(getComputedStyle(el).fontSize)
      if (px < 12) out.push(`font ${px}px ${desc(el)}`)
    }
    return [...new Set(out)]
  })
  expect(issues, `hand checks on ${where}`).toEqual([])
}

const screen = async (page: Page, where: string) => {
  await page.waitForTimeout(400)
  // Scroll to the end so the sticky action bar never covers a control while axe measures it.
  await page.evaluate(() => document.querySelector('.screen')?.scrollTo(0, 1e6))
  await axeClean(page, where)
  await handChecks(page, where)
  await page.evaluate(() => document.querySelector('.screen')?.scrollTo(0, 0))
}

for (const scheme of ['dark', 'light'] as const) {
  test(`axe, tap targets, text size and focus styles on every screen (${scheme})`, async ({ page }) => {
    test.setTimeout(240_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    const tab = (n: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: n }).click()

    // Empty states
    await screen(page, 'Home (empty)')
    await tab('Workouts'); await screen(page, 'Workouts (empty)')
    await tab('Progress'); await screen(page, 'Progress (empty)')
    await tab('You'); await screen(page, 'You')
    for (const n of ['Achievements', 'Streak calendar', 'Weekly recap', 'Body', 'Quests and medals', 'Settings', 'Data', 'Shortcuts', 'Credits']) {
      await page.getByRole('button', { name: n }).click(); await screen(page, n)
      await page.getByRole('button', { name: 'Back to You' }).click()
    }

    // Build my plan, then the Workouts tab with its undo toast
    await tab('Workouts')
    await page.getByRole('button', { name: 'Build my plan' }).click(); await screen(page, 'Build my plan')
    await page.getByRole('button', { name: 'Create plan' }).click()
    await expect(page.getByRole('status')).toContainText('Plan created')
    await screen(page, 'Workouts with routines and toast')
    await page.locator('.item-btn').first().click(); await screen(page, 'Routine editor')
    await page.getByRole('button', { name: 'Back to Workouts' }).click()
    await page.getByRole('button', { name: /^More actions/ }).first().click(); await screen(page, 'Routine menu')

    // RPE on, so the workout screens below include the RPE rows
    await tab('You'); await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByRole('switch', { name: /Log effort/ }).click()
    await expect(page.getByRole('switch', { name: /Log effort/ })).toHaveAttribute('aria-checked', 'true')
    await screen(page, 'Settings (RPE on)')
    // Lock-screen rest alert section with a field and an error status line
    await page.getByLabel('Worker URL').fill('http://example.test')
    await page.getByRole('switch', { name: /Alert when rest is over/ }).click()
    await expect(page.getByText(/must start with https/)).toBeVisible()
    await screen(page, 'Settings (rest alert error)')
    await page.getByLabel('Worker URL').fill('')

    // A workout: picker, create form, logging with the rest timer, finish
    await tab('Home')
    await page.evaluate(() => { location.hash = '#/start' }) // an empty workout on any weekday (Home shows a routine's Start button on planned days)
    await screen(page, 'Workout (empty)')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await expect(page.getByRole('dialog', { name: 'Add exercise' })).toBeVisible()
    await screen(page, 'Picker')
    await page.getByPlaceholder(/search/i).fill('zzzzqq')
    await page.getByRole('button', { name: /Create .* as custom/ }).click(); await screen(page, 'Create exercise')
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    await pickBench(page)
    await page.getByLabel('Set 1 weight (kg)').fill('60')
    await page.getByLabel('Set 1 reps').fill('8')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
    await screen(page, 'Workout logging with rest timer (RPE chips open)')
    await page.getByRole('group', { name: 'Set 1 effort (RPE)' }).getByRole('button', { name: 'RPE 8' }).click()
    await expect(page.getByRole('button', { name: /Set 1 effort RPE 8/ })).toBeVisible()
    await screen(page, 'Workout with an RPE value')
    await page.getByRole('button', { name: /^Set 1\. Type, tags and note/ }).click()
    await expect(page.getByRole('dialog', { name: 'Set 1' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Drop set' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Pain' }).click()
    await page.getByRole('dialog').getByLabel('Note').fill('Left shoulder pinched')
    await screen(page, 'Set details sheet')
    await page.keyboard.press('Escape')
    await expect(page.locator('.set-note')).toBeVisible()
    await screen(page, 'Workout with a set note')
    await page.getByRole('button', { name: /^More for/ }).click()
    await expect(page.getByRole('dialog', { name: 'Bench press' })).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('button', { name: /^Plates/ })).toBeVisible() // barbell
    await screen(page, 'Exercise menu sheet')
    await page.getByRole('dialog').getByRole('button', { name: /^Rest time/ }).click()
    await expect(page.getByRole('dialog', { name: 'Rest time' })).toBeVisible()
    await screen(page, 'Rest time sheet')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /^More for/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: /^Plates/ }).click()
    await expect(page.getByRole('dialog', { name: 'Plate calculator' })).toBeVisible()
    await expect(page.getByRole('dialog')).toContainText('Each side: 1 × 20')
    await screen(page, 'Plate calculator sheet')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Finish' }).click()
    await expect(page.getByRole('heading', { name: 'Workout saved' })).toBeVisible()
    await screen(page, 'Finish summary')
    await page.getByRole('button', { name: 'Done', exact: true }).click()

    // With data
    await screen(page, 'Home (with data)')
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Edit workout' })).toBeVisible()
    await screen(page, 'Edit workout sheet')
    await page.keyboard.press('Escape')
    await tab('Progress'); await screen(page, 'Progress')
    await page.getByRole('button', { name: '30 days' }).click()
    await page.getByRole('button', { name: 'Show table' }).click(); await screen(page, 'Progress with muscle table')
    await page.getByRole('button', { name: 'Hide table' }).click()
    await page.getByRole('button', { name: '7 days' }).click()
    await page.getByRole('button', { name: 'History' }).click()
    await expect(page.getByRole('dialog', { name: /history/ })).toBeVisible()
    await screen(page, 'Exercise history sheet')
    await page.keyboard.press('Escape')
    await tab('You'); await screen(page, 'You (with data)')
    await page.getByRole('button', { name: 'Achievements' }).click(); await screen(page, 'Achievements (with data)')
    await page.getByRole('button', { name: 'Back to You' }).click()
    await page.getByRole('button', { name: 'Quests and medals' }).click(); await screen(page, 'Quests and medals (with data)')
    await page.getByRole('button', { name: 'Back to You' }).click()
    await page.getByRole('button', { name: 'Data' }).click(); await expect(page.getByText('Not backed up yet')).toBeVisible(); await screen(page, 'Data (never backed up)')
    await page.getByRole('button', { name: 'Back up now' }).click(); await expect(page.getByText('Last backup today')).toBeVisible(); await screen(page, 'Data (backed up)')
    await page.getByRole('button', { name: 'Back to You' }).click()
    await page.getByRole('button', { name: 'Shortcuts' }).click(); await expect(page.locator('.link-url').first()).toBeVisible(); await screen(page, 'Shortcuts (with routines)')
    await page.getByRole('button', { name: 'Back to You' }).click()
    await page.getByRole('button', { name: 'Data' }).click()
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: /^Import plan/ }).click()
    await (await chooser).setFiles(fileURLToPath(new URL('../fixtures/my-split.plan.json', import.meta.url)))
    await expect(page.getByRole('dialog', { name: 'Import plan' })).toBeVisible()
    await screen(page, 'Import plan preview')
    await page.getByRole('dialog', { name: 'Import plan' }).getByRole('button', { name: /^Import 7/ }).click()
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Home' }).click()
    await screen(page, 'Home with a plan')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Workouts' }).click()
    await page.getByRole('button', { name: /^Start/ }).first().click()
    await expect(page.getByRole('button', { name: /^More for/ }).first()).toBeVisible()
    await screen(page, 'Workout from a plan (hint, ranges, menus)')
  })
}

test('dialogs: role, label, focus moves in, Escape closes, focus returns', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  const opener = page.getByRole('button', { name: 'Add exercise' })
  await opener.focus()
  await opener.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Add exercise' })
  await expect(dialog).toHaveAttribute('aria-modal', 'true')
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true)
  // Tab never leaves the dialog
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab')
  expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('page structure: lang, viewport, landmarks, heading order, tab state, live region', async ({ page }) => {
  await page.goto('/')
  expect(await page.locator('html').getAttribute('lang')).toBe('en')
  const viewport = (await page.locator('meta[name=viewport]').getAttribute('content')) ?? ''
  expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale/i)
  await expect(page.getByRole('main')).toHaveCount(1)
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(1)
  await expect(page.getByRole('status')).toHaveCount(1) // the undo toast's live region is always present
  for (const name of ['Home', 'Workouts', 'Progress', 'You']) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name }).click()
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name })).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('h1:visible, h1.sr-only').first()).toBeAttached()
    const levels = await page.locator('h1, h2, h3').evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])))
    expect(levels[0], `${name}: starts with an h1`).toBe(1)
    levels.forEach((l, i) => { if (i > 0) expect(l, `${name}: heading order`).toBeLessThanOrEqual(levels[i - 1] + 1) })
  }
})

test('prefers-reduced-motion switches transitions and animations off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start workout' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await pickBench(page)
  const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter((el) => {
    const cs = getComputedStyle(el)
    return cs.animationName !== 'none' || cs.transitionDuration.split(',').some((d) => parseFloat(d) > 0)
  }).map((el) => el.tagName + '.' + el.className))
  expect(moving).toEqual([])
})

test('320px wide with 200% text: nothing scrolls sideways or is cut off', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
  const tab = (n: string) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: n }).click()
  const overflow = async (where: string) => {
    await page.waitForTimeout(300)
    const bad = await page.evaluate(() => {
      const out: string[] = []
      for (const el of [document.documentElement, document.querySelector('.screen'), document.querySelector('.sheet-body')]) {
        if (el && el.scrollWidth > el.clientWidth + 1) out.push(`${el.tagName}.${(el as HTMLElement).className} scrollWidth ${el.scrollWidth} > ${el.clientWidth}`)
      }
      for (const el of document.querySelectorAll('.screen button, .screen h1, .screen h2, .screen p, .screen label, .screen select, .screen input, .sheet button')) {
        if (el.closest('.weeks, .chips:not(.wrap), .actions')) continue
        const r = el.getBoundingClientRect()
        if (r.width > 0 && r.right > innerWidth + 1) out.push(`cut off: ${el.tagName}.${(el as HTMLElement).className} right ${Math.round(r.right)}`)
      }
      return out
    })
    expect(bad, where).toEqual([])
  }
  await overflow('Home')
  await tab('Workouts'); await overflow('Workouts')
  await page.getByRole('button', { name: 'Build my plan' }).click(); await overflow('Build my plan')
  await page.getByRole('button', { name: 'Create plan' }).click()
  await overflow('Workouts with routines')
  await tab('Progress'); await overflow('Progress')
  await tab('You'); await overflow('You')
  for (const n of ['Streak calendar', 'Weekly recap', 'Body', 'Quests and medals', 'Settings', 'Data', 'Shortcuts', 'Credits']) {
    await page.getByRole('button', { name: n }).click(); await overflow(n)
    await page.getByRole('button', { name: 'Back to You' }).click()
  }
})

for (const scheme of ['dark', 'light'] as const) {
  test(`record note, history with records and the finish records list pass the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    for (const w of ['60', '65']) {
      await page.getByRole('button', { name: 'Start workout' }).click()
      await page.getByRole('button', { name: 'Add exercise' }).click()
      await pickBench(page)
      await page.getByLabel('Set 1 weight (kg)').fill(w)
      await page.getByLabel('Set 1 reps').fill('5')
      await page.getByRole('button', { name: 'Done', exact: true }).click()
      if (w === '65') {
        await expect(page.locator('.pr-note')).toBeVisible()
        await page.waitForTimeout(2700) // pulse over
        await screen(page, 'Workout with a record note')
      }
      await page.getByRole('button', { name: 'Finish' }).click()
      if (w === '65') { await expect(page.getByText('Heaviest 60 → 65 kg')).toBeVisible(); await screen(page, 'Finish with records') }
      await page.getByRole('button', { name: 'Done', exact: true }).click()
    }
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Progress' }).click()
    await page.getByRole('button', { name: 'History' }).click()
    await expect(page.getByRole('dialog')).toContainText('PR')
    await screen(page, 'History with PR pills')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`weekly recap card, sheet and screen pass the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByRole('button', { name: 'Start workout' }).click()
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await pickBench(page)
    await page.getByLabel('Set 1 weight (kg)').fill('60')
    await page.getByLabel('Set 1 reps').fill('5')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Set done, tap to undo' })).toBeVisible()
    await page.getByRole('button', { name: 'Finish' }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    const sunday = new Date(); sunday.setDate(sunday.getDate() + (7 - sunday.getDay())); sunday.setHours(10, 0, 0, 0)
    await page.clock.setFixedTime(sunday)
    await page.reload()
    await expect(page.getByRole('region', { name: 'Weekly recap', exact: true })).toBeVisible()
    await screen(page, 'Home with the recap card')
    await page.getByRole('button', { name: 'See recap' }).click()
    await expect(page.getByRole('dialog', { name: 'Last week' })).toBeVisible()
    await screen(page, 'Recap sheet')
    await page.keyboard.press('Escape')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'You' }).click()
    await page.getByRole('button', { name: 'Weekly recap' }).click()
    await screen(page, 'Weekly recap screen')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`streak at risk banner and streak calendar pass the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByRole('button', { name: 'Start workout' }).click()
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await pickBench(page)
    await page.getByLabel('Set 1 weight (kg)').fill('60')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Set done, tap to undo' })).toBeVisible()
    await page.getByRole('button', { name: 'Finish' }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    const evening = new Date(); evening.setDate(evening.getDate() + 1); evening.setHours(19, 0, 0, 0)
    await page.clock.setFixedTime(evening)
    await page.reload()
    await expect(page.getByRole('region', { name: 'Streak at risk' })).toBeVisible()
    await screen(page, 'Home with the streak at risk banner')
    await page.getByRole('region', { name: 'Streak at risk' }).getByRole('button', { name: 'Rest day' }).click()
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'You' }).click()
    await screen(page, 'You with the best streak badge')
    await page.getByRole('button', { name: 'Streak calendar' }).click()
    await screen(page, 'Streak calendar')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`superset block, circuit and routine editor with a superset pass the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByRole('button', { name: 'Start workout' }).click()
    for (const [q, re] of [['bench press', /bench press/i], ['barbell row', /barbell row/i], ['bicep curl', /curl/i]] as const) {
      await page.getByRole('button', { name: 'Add exercise' }).click()
      await page.getByPlaceholder(/search/i).fill(q)
      await page.locator('.sheet .list button', { hasText: re, hasNotText: /create/i }).first().click()
    }
    await page.getByRole('button', { name: /^Superset with/ }).first().click()
    await expect(page.getByRole('group', { name: /^Superset:/ })).toBeVisible()
    await screen(page, 'Workout with a superset')
    await page.getByRole('button', { name: /^Superset with/ }).first().click()
    await expect(page.getByRole('group', { name: /^Circuit:/ })).toBeVisible()
    await screen(page, 'Workout with a circuit')
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Discard workout' }).click()
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Workouts' }).click()
    await page.getByRole('button', { name: 'Create routine' }).click()
    for (const [q, re] of [['barbell row', /barbell row/i], ['bicep curl', /curl/i]] as const) {
      await page.getByRole('button', { name: 'Add exercise' }).click()
      await page.getByPlaceholder(/search/i).fill(q)
      await page.locator('.sheet .list button', { hasText: re, hasNotText: /create/i }).first().click()
    }
    await page.getByRole('button', { name: /^Superset .* with/ }).click()
    await expect(page.locator('.ex-card.grouped')).toHaveCount(2)
    await screen(page, 'Routine editor with a superset')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`body log with a trend and the log sheet pass the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'You' }).click()
    await page.getByRole('button', { name: 'Body' }).click()
    for (const [d, w] of [['2026-01-01', '85'], ['2026-02-01', '83']]) {
      await page.getByRole('button', { name: 'Log today' }).click()
      await page.getByRole('dialog').getByLabel('Date').fill(d)
      await page.getByRole('dialog').getByLabel('Weight (kg)').fill(w)
      if (d === '2026-02-01') await screen(page, 'Body log sheet')
      await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }
    await expect(page.getByRole('img', { name: 'Weight over time' })).toBeVisible()
    await screen(page, 'Body with a trend')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`next-weight hint on the workout screen passes the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Start workout' }).click()
      await page.getByRole('button', { name: 'Add exercise' }).click()
      await pickBench(page)
      if (i === 0) {
        await page.getByLabel('Set 1 weight (kg)').fill('60')
        await page.getByLabel('Set 1 reps').fill('10')
        await page.getByRole('button', { name: 'Done', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Set done, tap to undo' })).toBeVisible()
        await page.getByRole('button', { name: 'Finish' }).click()
        await page.getByRole('button', { name: 'Done', exact: true }).click()
      }
    }
    await expect(page.getByRole('button', { name: /Try 62.5 kg/ })).toBeVisible()
    await screen(page, 'Workout with a next-weight hint')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`finish summary with a completed quest and a medal passes the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main' })
    await nav.getByRole('button', { name: 'You' }).click()
    await page.getByRole('button', { name: 'Settings' }).click()
    await page.getByLabel('Weekly goal').fill('1')
    await nav.getByRole('button', { name: 'Home' }).click()
    await page.getByRole('button', { name: 'Start workout' }).click()
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await pickBench(page)
    await page.getByLabel('Set 1 weight (kg)').fill('60')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Set done, tap to undo' })).toBeVisible()
    await page.getByRole('button', { name: 'Finish' }).click()
    await expect(page.getByRole('heading', { name: 'Quest complete' })).toBeVisible()
    await screen(page, 'Finish with a quest and a medal')
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await nav.getByRole('button', { name: 'You' }).click()
    await page.getByRole('button', { name: 'Quests and medals' }).click()
    await screen(page, 'Quests with a done quest and a medal')
  })
}

for (const scheme of ['dark', 'light'] as const) {
  test(`exercise menu with move, swap and note, the note sheet and a noted card pass the checks (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.emulateMedia({ colorScheme: scheme })
    await page.goto('/')
    await page.getByRole('button', { name: 'Start workout' }).click()
    for (const [q, re] of [['bench press', /^bench press/i], ['barbell row', /barbell row/i]] as const) {
      await page.getByRole('button', { name: 'Add exercise' }).click()
      await page.getByPlaceholder(/search/i).fill(q)
      await page.locator('.sheet .list button', { hasText: re, hasNotText: /create/i }).first().click()
    }
    await page.getByRole('button', { name: /^More for Bench press/ }).click()
    await expect(page.getByRole('dialog', { name: 'Bench press' }).getByRole('button', { name: /^Move up/ })).toBeDisabled()
    await screen(page, 'Exercise menu with move, swap and note')
    await page.getByRole('dialog').getByRole('button', { name: /^Note/ }).click()
    await page.getByRole('dialog', { name: 'Note for Bench press' }).getByLabel('Note').fill('Seat 4, grip narrow')
    await screen(page, 'Exercise note sheet')
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: /^Note for Bench press: Seat 4/ })).toBeVisible()
    await screen(page, 'Workout with an exercise note')
    await page.getByRole('button', { name: /^More for Bench press/ }).click()
    await expect(page.getByRole('dialog', { name: 'Bench press' }).getByRole('button', { name: /^Note\s*Seat 4/ })).toBeVisible()
    await screen(page, 'Exercise menu with a note')
    await page.getByRole('dialog').getByRole('button', { name: /^Swap exercise/ }).click()
    await expect(page.getByRole('dialog', { name: 'Swap exercise' })).toBeVisible()
    await screen(page, 'Swap picker')
    await page.keyboard.press('Escape')
    // past-workout editor with the note field
    await page.getByRole('button', { name: 'Done', exact: true }).first().click()
    await page.getByRole('button', { name: 'Finish' }).click()
    await expect(page.getByRole('heading', { name: 'Workout saved' })).toBeVisible()
    await page.getByRole('button', { name: /^(Done|Close|Continue|Back to Home)/ }).first().click()
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Edit workout' }).getByLabel('Note for Bench press')).toHaveValue('Seat 4, grip narrow')
    await screen(page, 'Edit workout sheet with exercise notes')
  })
}
