import { createClient } from '@supabase/supabase-js'
import { expect, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'

if (existsSync('.env.local')) process.loadEnvFile('.env.local')

export const openAdd = (page: Page) => page.getByRole('button', { name: 'Add spending', exact: true }).click()

/** The short message at the foot of the screen. */
export const message = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text })

/** Add a spend the way a person does, starting from any screen with the bottom bar. */
export async function addSpend(page: Page, rupees: string, category: string, note = '') {
  await openAdd(page)
  const screen = page.getByRole('dialog', { name: 'Add spending' })
  for (const digit of rupees) await screen.getByRole('button', { name: digit, exact: true }).click()
  await screen.getByRole('button', { name: category, exact: true }).click()
  if (note) await screen.getByLabel('What was it for? (optional)').fill(note)
  await screen.getByRole('button', { name: /^Add ₹/ }).click()
  await expect(screen).toBeHidden()
  await page.waitForTimeout(400) // For this long, the bottom bar ignores taps as part of a double tap.
}

/** Wait until nothing is left to save. */
export async function expectSaved(page: Page) {
  await expect(page.getByText('waiting to sync')).toHaveCount(0)
  await expect
    .poll(() => page.evaluate(() => Object.entries(localStorage).filter(([key, value]) => key.startsWith('outbox:') && value !== '[]').length))
    .toBe(0)
}

/** The database as the person signed in on this page sees it. */
export async function databaseOf(page: Page) {
  const cookies = (await page.context().cookies())
    .filter(({ name }) => /^sb-.*-auth-token(\.\d+)?$/.test(name))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
  const value = decodeURIComponent(cookies.map((cookie) => cookie.value).join(''))
  const session = JSON.parse(Buffer.from(value.replace('base64-', ''), 'base64url').toString())
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { global: { headers: { Authorization: `Bearer ${session.access_token}` } }, auth: { persistSession: false } },
  )
}

/** Reload, and wait until the page has finished arriving. Until then, parts of it can be there twice, one hidden. */
export async function reload(page: Page) {
  await page.reload()
  await expect(page.locator('[hidden][id^="S:"]')).toHaveCount(0)
}
