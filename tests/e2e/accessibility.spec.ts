import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { newEmail, requestCode, signIn } from './helpers/mail'
import { addSpend, expectSaved, message, openAdd } from './helpers/spends'

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect(violations).toEqual([])
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`in ${colorScheme} mode`, () => {
    test.use({ colorScheme })

    test('the email step is accessible, with and without an error', async ({ page }) => {
      await page.goto('/login')
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Email me a code' }).click()
      await expect(page.locator('form').getByRole('alert')).toBeVisible()
      await expectAccessible(page)
    })

    test('the code step is accessible', async ({ page }) => {
      await requestCode(page, newEmail())
      await expectAccessible(page)
    })

    test('home is accessible', async ({ page }) => {
      await signIn(page, newEmail())
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectAccessible(page)
    })

    test('home with spends, and the Add screen, are accessible', async ({ page }) => {
      await signIn(page, newEmail())
      await addSpend(page, '120', 'Travel', 'Auto to the station')
      await page.waitForTimeout(300) // Let the message finish arriving.
      await expectAccessible(page)
      await openAdd(page)
      await page.getByRole('button', { name: 'Enter an amount' }).click()
      await expectAccessible(page)
    })

    test('History with a spend open, and editing it, are accessible', async ({ page }) => {
      await signIn(page, newEmail())
      await addSpend(page, '120', 'Travel', 'Auto to the station')
      await expectSaved(page)
      await page.getByRole('link', { name: 'History' }).click()
      await page.getByRole('button', { name: 'Auto to the station' }).click()
      await page.waitForTimeout(300)
      await expectAccessible(page)
      await page.getByRole('button', { name: 'Edit' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expectAccessible(page)
    })

    test('the offline and not-saved bars are accessible', async ({ page, context }) => {
      test.slow()
      await signIn(page, newEmail())
      await context.setOffline(true)
      await addSpend(page, '80', 'Travel', 'Auto rickshaw')
      await page.waitForTimeout(300)
      await expectAccessible(page)
      await page.route('**/*', (route) => (route.request().headers()['next-action'] ? route.abort() : route.fallback()))
      await context.setOffline(false)
      await expect(message(page, 'isn’t saved online')).toBeVisible({ timeout: 20_000 })
      await expectAccessible(page)
    })
  })
}
