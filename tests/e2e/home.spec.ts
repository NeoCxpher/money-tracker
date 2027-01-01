import { expect, test } from '@playwright/test'
import { newEmail, signIn } from './helpers/mail'

test('a new person sees this month and an empty wallet', async ({ page }) => {
  await signIn(page, newEmail())
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Your \w+ starts here$/)
  await expect(page.getByText('₹0')).toBeVisible()
})

test('two people never see each other’s account', async ({ browser }) => {
  const [asha, ravi] = [newEmail(), newEmail()]
  const pages = await Promise.all(
    [asha, ravi].map(async (email) => {
      const page = await (await browser.newContext()).newPage()
      await signIn(page, email)
      return page
    }),
  )
  await expect(pages[0].getByText(asha)).toBeVisible()
  await expect(pages[0].getByText(ravi)).toHaveCount(0)
  await expect(pages[1].getByText(ravi)).toBeVisible()
  await expect(pages[1].getByText(asha)).toHaveCount(0)
})

test('signing out locks the app', async ({ page }) => {
  await signIn(page, newEmail())
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/login')
  await page.goto('/')
  await expect(page).toHaveURL('/login')
})

test('signing out without a connection explains instead of breaking', async ({ page, context }) => {
  await signIn(page, newEmail())
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'That didn’t work' })).toBeVisible()
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
})

test('opening sign-in while signed in goes home', async ({ page }) => {
  await signIn(page, newEmail())
  await page.goto('/login')
  await expect(page).toHaveURL('/')
})
