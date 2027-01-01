import { expect, test, type Page } from '@playwright/test'
import { newEmail, signIn } from './helpers/mail'
import { addSpend, databaseOf, expectSaved, message, reload } from './helpers/spends'

const row = (page: Page, note: string) => page.getByRole('listitem').filter({ hasText: note })
const open = (page: Page, note: string) => row(page, note).getByRole('button', { name: note }).click()

async function historyWithAuto(page: Page) {
  await signIn(page, newEmail())
  await addSpend(page, '60', 'Food', 'Chai')
  await addSpend(page, '120', 'Travel', 'Auto to the station')
  await expectSaved(page)
  await page.getByRole('link', { name: 'History' }).click()
  await expect(page.getByTestId('day-total')).toHaveText('₹180')
}

/** What the database holds, in the order it was added. */
async function saved(page: Page) {
  const database = await databaseOf(page)
  const { data } = await database.from('spends').select('note, amount_paise, categories(name)').order('created_at')
  return data!.map((spend) => `${spend.note} ${spend.amount_paise} ${(spend.categories as unknown as { name: string }).name}`)
}

test('move to another category, and undo', async ({ page }) => {
  await historyWithAuto(page)
  await open(page, 'Auto to the station')
  await expect(row(page, 'Auto to the station').getByRole('button', { name: 'Auto to the station' }))
    .toHaveAttribute('aria-expanded', 'true')
  await row(page, 'Auto to the station').getByRole('button', { name: 'Groceries' }).click()
  await expect(message(page, 'Moved to Groceries')).toBeVisible()
  await expect(row(page, 'Auto to the station')).toContainText('Groceries')
  await expect.poll(() => saved(page)).toContain('Auto to the station 12000 Groceries')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row(page, 'Auto to the station')).toContainText('Travel')
  await expect.poll(() => saved(page)).toContain('Auto to the station 12000 Travel')
})

test('edit the amount, note and date', async ({ page }) => {
  await historyWithAuto(page)
  await open(page, 'Auto to the station')
  await row(page, 'Auto to the station').getByRole('button', { name: 'Edit' }).click()
  const screen = page.getByRole('dialog', { name: 'Edit spending' })
  for (let i = 0; i < 2; i++) await screen.getByRole('button', { name: 'Delete last digit' }).click()
  await screen.getByRole('button', { name: '5', exact: true }).click()
  await screen.getByRole('button', { name: '0', exact: true }).click()
  await screen.getByLabel('What was it for? (optional)').fill('Cab to the station')

  const today = await screen.getByLabel('Date').inputValue()
  const shift = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10)
  await screen.getByLabel('Date').fill(shift(1))
  await screen.getByRole('button', { name: 'Save changes' }).click()
  await expect(screen.getByRole('alert')).toHaveText('Choose today or an earlier date.')

  await screen.getByLabel('Date').fill(shift(-1))
  await screen.getByRole('button', { name: 'Save changes' }).click()
  await expect(screen).toHaveCount(0)
  await expect(message(page, 'Changes saved')).toBeVisible()
  const yesterday = page.getByRole('region', { name: 'Yesterday' })
  await expect(yesterday.getByText('Cab to the station')).toBeVisible()
  await expect(yesterday.getByTestId('day-total')).toHaveText('₹150')
  await expect.poll(() => saved(page)).toContain('Cab to the station 15000 Travel')
  await reload(page)
  await expect(yesterday.getByTestId('day-total')).toHaveText('₹150')
})

test('paise survive an edit that doesn’t touch the amount', async ({ page }) => {
  await historyWithAuto(page)
  const database = await databaseOf(page)
  await database.from('spends').update({ amount_paise: 9950 }).eq('note', 'Chai')
  await reload(page)
  await open(page, 'Chai')
  await row(page, 'Chai').getByRole('button', { name: 'Edit' }).click()
  const screen = page.getByRole('dialog')
  await expect(screen.getByText('₹99.50')).toBeVisible()
  await screen.getByLabel('What was it for? (optional)').fill('Masala chai')
  await screen.getByRole('button', { name: 'Save changes' }).click()
  await expect.poll(() => saved(page)).toContain('Masala chai 9950 Food')
})

test('delete, then undo, puts it back where it was', async ({ page }) => {
  await historyWithAuto(page)
  await open(page, 'Chai')
  await row(page, 'Chai').getByRole('button', { name: 'Delete' }).click()
  await expect(message(page, 'Chai deleted')).toBeVisible()
  await expect(row(page, 'Chai')).toHaveCount(0)
  await expect(page.getByTestId('day-total')).toHaveText('₹120')
  await expect.poll(async () => (await saved(page)).length).toBe(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('listitem').nth(1)).toContainText('Chai')
  await expect.poll(async () => (await saved(page)).length).toBe(2)
  await reload(page)
  await expect(page.getByRole('listitem').nth(1)).toContainText('Chai')
})

test('an Undo pressed straight away is not overtaken by the delete', async ({ page }) => {
  await historyWithAuto(page)
  await open(page, 'Chai')
  await row(page, 'Chai').getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(row(page, 'Chai')).toBeVisible()
  await page.waitForTimeout(1_500)
  await reload(page)
  await expect(row(page, 'Chai')).toBeVisible()
  expect(await saved(page)).toHaveLength(2)
})

test('a failed delete puts the row back', async ({ page, context }) => {
  await historyWithAuto(page)
  await open(page, 'Auto to the station')
  await context.setOffline(true)
  await row(page, 'Auto to the station').getByRole('button', { name: 'Delete' }).click()
  await expect(message(page, 'Couldn’t delete Auto to the station. Check your connection and try again.')).toBeVisible()
  await expect(row(page, 'Auto to the station')).toBeVisible()
  await expect(page.getByTestId('day-total')).toHaveText('₹180')
})

test('the next spend takes the focus after a delete', async ({ page }) => {
  await historyWithAuto(page)
  await open(page, 'Auto to the station')
  await row(page, 'Auto to the station').getByRole('button', { name: 'Delete' }).click()
  await expect(row(page, 'Chai').getByRole('button', { name: 'Chai' })).toBeFocused()
})

test('a waiting spend cannot be opened yet', async ({ page, context }) => {
  await historyWithAuto(page)
  await context.setOffline(true)
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await expect(row(page, 'Auto rickshaw')).toBeVisible()
  await expect(row(page, 'Auto rickshaw').getByRole('button')).toHaveCount(0)
})

test('home follows a change made in History', async ({ page }) => {
  await historyWithAuto(page)
  await open(page, 'Auto to the station')
  await row(page, 'Auto to the station').getByRole('button', { name: 'Delete' }).click()
  await expect.poll(async () => (await saved(page)).length).toBe(1)
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByTestId('spent')).toHaveText('₹60')
  await page.getByRole('link', { name: 'See all' }).click()
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()
})

for (const wait of [0, 310, 500]) {
  test(`changing tab while a change is being fetched never leaves a blank page (${wait} ms in)`, async ({ page }) => {
    await historyWithAuto(page)
    await open(page, 'Auto to the station')
    // A slow connection, so the tap lands while the app is still catching up.
    let deleted = false
    await page.route(/./, async (route) => {
      const response = await route.fetch()
      deleted ||= route.request().method() === 'POST'
      await new Promise((done) => setTimeout(done, 300))
      await route.fulfill({ response })
    })
    await row(page, 'Auto to the station').getByRole('button', { name: 'Delete' }).click()
    await expect.poll(() => deleted, { intervals: [10] }).toBe(true)
    await page.waitForTimeout(wait)
    await page.getByRole('link', { name: 'Home' }).click()
    await expect(page.getByTestId('spent')).toHaveText('₹60')
    await page.getByRole('link', { name: 'History' }).click()
    await expect(page.getByTestId('day-total')).toHaveText('₹60')
  })
}

test('a deleted spend never flashes back while it is being saved', async ({ page }) => {
  await historyWithAuto(page)
  const watch = () => page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { seen })
    const note = () => {
      const row = [...document.querySelectorAll('main li')].find((item) => item.textContent?.includes('Auto'))
      const state = row ? (row.textContent!.includes('Groceries') ? 'moved' : 'there') : 'gone'
      if (seen.at(-1) !== state) seen.push(state)
    }
    note()
    new MutationObserver(note).observe(document.body, { subtree: true, childList: true, characterData: true })
  })
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen)

  await open(page, 'Auto to the station')
  await expect(row(page, 'Auto to the station').getByRole('button', { name: 'Groceries' })).toBeVisible()
  await row(page, 'Auto to the station').getByRole('button', { name: 'Groceries' }).click()
  await expect.poll(() => saved(page)).toContain('Auto to the station 12000 Groceries')
  await page.waitForTimeout(500)
  await watch()
  await open(page, 'Auto to the station')
  await row(page, 'Auto to the station').getByRole('button', { name: 'Delete' }).click()
  await expect.poll(async () => (await saved(page)).length).toBe(1)
  await page.waitForTimeout(800)
  expect(await seen()).toEqual(['moved', 'gone'])
})
