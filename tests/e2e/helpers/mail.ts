import { expect, type Page } from '@playwright/test'

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324'

export const newEmail = () => `asha-${crypto.randomUUID()}@example.com`

async function messages(email: string): Promise<{ ID: string }[]> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
  return (await res.json()).messages
}

/** The six digits in the newest email sent to this address, once there are more than `seen`. */
export async function latestCode(email: string, seen = 0): Promise<string> {
  await expect.poll(async () => (await messages(email)).length).toBeGreaterThan(seen)
  const [newest] = await messages(email)
  const { Text } = await (await fetch(`${MAILPIT}/api/v1/message/${newest.ID}`)).json()
  const code = /\b\d{6}\b/.exec(Text)?.[0]
  expect(code, 'the email contains a six-digit code').toBeTruthy()
  return code!
}

/** Fill in the email step and return the code that arrives. */
export async function requestCode(page: Page, email: string): Promise<string> {
  const address = email.trim().toLowerCase()
  const seen = (await messages(address)).length
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button', { name: 'Email me a code' }).click()
  await expect(page.getByLabel('Six-digit code')).toBeFocused()
  return latestCode(address, seen)
}

export async function signIn(page: Page, email: string) {
  const code = await requestCode(page, email)
  await page.getByLabel('Six-digit code').fill(code)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}

/** Wait until the local server will email the same person again. See max_frequency in supabase/config.jsonc. */
export const waitForNextCode = (page: Page) => page.waitForTimeout(5_500)
