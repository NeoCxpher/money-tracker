import { expect, test } from '@playwright/test'

test('a signed-out visitor is sent to sign in', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/login')
})

test('a made-up session cookie does not open the app', async ({ context, page }) => {
  await context.addCookies([
    { name: 'sb-127-auth-token', value: 'base64-e30', url: 'http://127.0.0.1:3000' },
  ])
  await page.goto('/')
  await expect(page).toHaveURL('/login')
})
