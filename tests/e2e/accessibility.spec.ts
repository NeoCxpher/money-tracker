import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { newEmail, requestCode, signIn } from './helpers/mail'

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
  })
}
