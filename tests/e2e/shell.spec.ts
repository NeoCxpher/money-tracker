import { expect, test } from '@playwright/test'

test('sign-in page has the app look', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('See where your money goes')
  await expect(page).toHaveTitle('Pocketwise')
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Anek Latin')
})

test('follows the phone into dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await expect(page.locator('main')).toHaveCSS('color', 'rgb(255, 255, 255)')
})

test('fits a 360px phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/login')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test('search engines are asked to stay away', async ({ page }) => {
  await page.goto('/login')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
})
