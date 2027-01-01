import { expect, test, type Page, type Route } from '@playwright/test'
import { newEmail, signIn, waitForNextCode } from './helpers/mail'
import { addSpend, expectSaved, message, reload } from './helpers/spends'

/** Stop every save, as if the server could not be reached. */
const isSave = (route: Route) => Boolean(route.request().headers()['next-action'])
async function blockSaves(page: Page, before?: (route: Route) => Promise<unknown>) {
  await page.route('**/*', async (route) => {
    if (!isSave(route)) return route.fallback()
    await before?.(route)
    await route.abort()
  })
}

test('adding offline shows the spend, then saves it', async ({ page, context }) => {
  await signIn(page, newEmail())
  await context.setOffline(true)
  await expect(message(page, 'You’re offline')).toBeVisible()
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await expect(page.getByText('Today, waiting to sync')).toBeVisible()
  await expect(page.getByTestId('spent')).toHaveText('₹80')
  await context.setOffline(false)
  await expect(page.getByText('Today, Travel')).toBeVisible()
  await expect(message(page, 'You’re offline')).toHaveCount(0)
  await expectSaved(page)
  await reload(page)
  await expect(page.getByText('Auto rickshaw')).toHaveCount(1)
  await expect(page.getByTestId('spent')).toHaveText('₹80')
})

test('a lost reply does not count twice', async ({ page }) => {
  await signIn(page, newEmail())
  let sent = 0
  // The server gets the save, but the phone never hears back.
  await blockSaves(page, async (route) => { sent++; await route.fetch() })
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await expect.poll(() => sent).toBeGreaterThan(0)
  await expect(page.getByText('Today, waiting to sync')).toBeVisible()
  await reload(page)
  await expect(page.getByTestId('spent')).toHaveText('₹80')
  await expect(page.getByText('Auto rickshaw')).toHaveCount(1)
  await page.unrouteAll({ behavior: 'wait' })
  await reload(page)
  await expectSaved(page)
  await expect(page.getByTestId('spent')).toHaveText('₹80')
  await expect(page.getByText('Auto rickshaw')).toHaveCount(1)
})

test('a failed save says what, and Try again saves it', async ({ page }) => {
  test.slow() // Waits for the quiet retries, which take 10 seconds.
  await signIn(page, newEmail())
  await blockSaves(page)
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await expect(message(page, '₹80 for Auto rickshaw isn’t saved online')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('It’s still safe on this phone.')).toBeVisible()
  await page.unrouteAll({ behavior: 'wait' })
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Today, Travel')).toBeVisible()
  await expectSaved(page)
})

test('closing the app keeps the spend', async ({ page, context }) => {
  await signIn(page, newEmail())
  await blockSaves(page)
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await page.close()
  const again = await context.newPage()
  await again.goto('/')
  await expect(again.getByText('Auto rickshaw')).toBeVisible()
  await expectSaved(again)
})

test('another person on the same phone never sees it', async ({ page }) => {
  test.slow()
  const [asha, ravi] = [newEmail(), newEmail()]
  await signIn(page, asha)
  let blocked = true
  // Let signing in and out through, and stop only saves, which carry the note.
  await page.route('**/*', (route) =>
    blocked && route.request().postData()?.includes('Secret gift') ? route.abort() : route.fallback())
  await addSpend(page, '500', 'Shopping', 'Secret gift')
  await expect(page.getByText('waiting to sync')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/login')
  blocked = false
  await signIn(page, ravi)
  await expect(page.getByText('Your first payment goes here')).toBeVisible()
  await expect(page.getByText('Secret gift')).toHaveCount(0)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL('/login')
  await waitForNextCode(page)
  await signIn(page, asha)
  await expect(page.getByText('Secret gift')).toBeVisible()
  await expectSaved(page)
})

test('Undo while offline leaves nothing behind', async ({ page, context }) => {
  await signIn(page, newEmail())
  await context.setOffline(true)
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Your first payment goes here')).toBeVisible()
  await context.setOffline(false)
  await expectSaved(page)
  await reload(page)
  await expect(page.getByText('Your first payment goes here')).toBeVisible()
})

test('a session that ended keeps the spend for next time', async ({ page, context }) => {
  const email = newEmail()
  await signIn(page, email)
  await expect(page.getByRole('button', { name: 'Add spending by hand' })).toBeVisible()
  await context.clearCookies()
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await waitForNextCode(page)
  await signIn(page, email)
  await expect(page.getByText('Auto rickshaw')).toBeVisible()
  await expectSaved(page)
})
