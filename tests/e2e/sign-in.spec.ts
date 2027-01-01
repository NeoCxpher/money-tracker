import { expect, test, type Page } from '@playwright/test'
import { newEmail, requestCode } from './helpers/mail'

const WRONG = 'That code is wrong or has expired. Check it, or send a new one.'

// Scoped to the form, because Next.js keeps an empty alert of its own on every page.
const alert = (page: Page) => page.locator('form').getByRole('alert')

test('signs in with a code pasted with a space', async ({ page }) => {
  const code = await requestCode(page, newEmail())
  await page.getByLabel('Six-digit code').fill(`${code.slice(0, 3)} ${code.slice(3)}`)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
})

test('capitals and spaces in the email are cleaned up', async ({ page }) => {
  const email = newEmail()
  await requestCode(page, ` ${email.toUpperCase()} `)
  await expect(page.getByText(email)).toBeVisible()
})

test('something that is not an email explains what to type', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Email address').fill('asha@')
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await expect(alert(page)).toHaveText('Type your email address, like asha@example.com.')
  await expect(page.getByLabel('Email address')).toHaveValue('asha@')
  await expect(page.getByLabel('Email address')).toBeFocused()
})

test('a wrong code keeps the email and explains', async ({ page }) => {
  const email = newEmail()
  const code = await requestCode(page, email)
  await page.getByLabel('Six-digit code').fill(code === '000000' ? '111111' : '000000')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(alert(page)).toHaveText(WRONG)
  await expect(page.getByText(email)).toBeVisible()
  await expect(page.getByLabel('Six-digit code')).toBeFocused()
})

test('a second code within a minute says to wait', async ({ page }) => {
  await requestCode(page, newEmail())
  await page.getByRole('button', { name: 'Send a new code' }).click()
  await expect(alert(page)).toContainText('Wait a minute')
  await expect(page.getByLabel('Six-digit code')).toBeVisible()
})

test('going back lets you use a different email', async ({ page }) => {
  const email = newEmail()
  await requestCode(page, email)
  await page.getByRole('button', { name: 'Use a different email' }).click()
  await expect(page.getByLabel('Email address')).toHaveValue(email)
})

test('the email has a code and no link', async ({ page }) => {
  const email = newEmail()
  await requestCode(page, email)
  const search = await page.request.get(
    `http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`,
  )
  const [message] = (await search.json()).messages
  expect(message.Subject).toBe('Your Money tracker code')
  const body = await (await page.request.get(`http://127.0.0.1:54324/api/v1/message/${message.ID}`)).json()
  expect(body.HTML).not.toContain('href')
})

test('losing the connection explains instead of breaking', async ({ page, context }) => {
  await page.goto('/login')
  await page.getByLabel('Email address').fill(newEmail())
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await expect(alert(page)).toHaveText(
    'We couldn’t reach sign-in. Check your connection and try again.',
  )
})

test('a new code can be sent once the wait is over', async ({ page }) => {
  const email = newEmail()
  const first = await requestCode(page, email)
  await page.waitForTimeout(5_500) // Longer than max_frequency in supabase/config.jsonc.
  await page.getByRole('button', { name: 'Send a new code' }).click()
  await expect(page.getByRole('status')).toHaveText('We sent a new code. The old one no longer works.')
  await page.getByLabel('Six-digit code').fill(first)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(alert(page)).toHaveText(WRONG)
})

test('a reload while fetching the code does not lock you out', async ({ page }) => {
  const email = newEmail()
  const code = await requestCode(page, email)
  await page.reload()
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await expect(alert(page)).toContainText('Wait a minute')
  await page.getByLabel('Six-digit code').fill(code)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
})
