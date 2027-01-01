import { expect, test, type Page } from '@playwright/test'
import { newEmail, signIn } from './helpers/mail'
import { addSpend, databaseOf, expectSaved, message, openAdd, reload } from './helpers/spends'

async function notes(page: Page) {
  const { data } = await (await databaseOf(page)).from('spends').select('note')
  return data!.map(({ note }) => note).sort()
}

test('two open tabs keep each other’s unsaved spends', async ({ page, context }) => {
  await signIn(page, newEmail())
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await context.setOffline(true)
  await addSpend(other, '111', 'Food', 'From the other tab')
  await addSpend(page, '222', 'Food', 'From this tab')
  await expect(page.getByTestId('spent')).toHaveText('₹333')
  await other.close()
  await context.setOffline(false)
  await expect.poll(() => notes(page), { timeout: 10_000 }).toEqual(['From the other tab', 'From this tab'])
  await expect(page.getByText('waiting to sync')).toHaveCount(0)
  await expect(page.getByTestId('spent')).toHaveText('₹333')
})

test('a spend saved by another tab stops waiting here too', async ({ page, context }) => {
  await signIn(page, newEmail())
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('button', { name: 'Sign out' })).toBeVisible()
  await context.setOffline(true)
  await addSpend(other, '111', 'Food', 'Chai')
  await expect(page.getByText('Chai')).toBeVisible()
  await context.setOffline(false)
  for (const tab of [page, other]) {
    await expect(tab.getByText('Today, Food')).toBeVisible()
    await expect(tab.getByTestId('spent')).toHaveText('₹111')
  }
})

test('undoing a delete without a connection keeps the spend until it can be saved', async ({ page, context }) => {
  await signIn(page, newEmail())
  await addSpend(page, '60', 'Food', 'Chai')
  await expectSaved(page)
  await page.getByRole('link', { name: 'History' }).click()
  await page.getByRole('button', { name: 'Chai' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect.poll(() => notes(page)).toEqual([])
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Food, waiting to sync')).toBeVisible()
  await expect(page.getByTestId('day-total')).toHaveText('₹60')
  await context.setOffline(false)
  await expect.poll(() => notes(page), { timeout: 10_000 }).toEqual(['Chai'])
  await reload(page)
  await expect(page.getByTestId('day-total')).toHaveText('₹60')
})

test('pressing Add twice saves once and stays in the app', async ({ page }) => {
  await signIn(page, newEmail())
  await openAdd(page)
  const screen = page.getByRole('dialog')
  for (const digit of ['5', '0']) await screen.getByRole('button', { name: digit, exact: true }).click()
  await screen.getByRole('button', { name: 'Add ₹50 to Food' }).evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })
  await expect(message(page, 'Added ₹50 to Food')).toBeVisible()
  await expect.poll(async () => (await notes(page)).length).toBe(1)
  await page.waitForTimeout(500)
  expect(new URL(page.url()).pathname).toBe('/')
  await expect(page.getByTestId('spent')).toHaveText('₹50')
  expect(await notes(page)).toHaveLength(1)
})

test('a double tap on Add doesn’t press what is underneath', async ({ page }) => {
  await signIn(page, newEmail())
  await openAdd(page)
  const screen = page.getByRole('dialog')
  for (const digit of ['5', '0']) await screen.getByRole('button', { name: digit, exact: true }).click()
  const { x, y, width } = (await page.getByRole('link', { name: 'History', includeHidden: true }).boundingBox())!
  await screen.getByRole('button', { name: 'Add ₹50 to Food' }).click()
  await page.waitForTimeout(80)
  await page.mouse.click(x + width / 2, y + 20)
  await page.waitForTimeout(700)
  expect(new URL(page.url()).pathname).toBe('/')
  await page.getByRole('link', { name: 'History' }).click()
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()
})

test('an app left open overnight catches up when it is opened again', async ({ page }) => {
  await signIn(page, newEmail())
  const database = await databaseOf(page)
  const { data } = await database.from('categories').select('id').limit(1).single()
  const now = new Date()
  const { error } = await database.from('spends').insert({
    id: crypto.randomUUID(), category_id: data!.id, amount_paise: 7000, note: 'Added elsewhere',
    spent_on: new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10),
  })
  expect(error).toBeNull()
  const reopen = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.clock.setFixedTime(new Date(now.getTime() + 24 * 3_600_000))
  await reopen()
  await expect(page.getByTestId('spent')).toHaveText('₹70')
})
