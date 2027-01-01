import { expect, test, type Page } from '@playwright/test'
import { newEmail, signIn } from './helpers/mail'
import { addSpend, databaseOf, expectSaved, openAdd, reload } from './helpers/spends'

const openHistory = async (page: Page) => {
  await page.getByRole('link', { name: 'History' }).click()
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()
}

async function withThreeSpends(page: Page) {
  await signIn(page, newEmail())
  await addSpend(page, '120', 'Travel', 'Auto to the station')
  await addSpend(page, '60', 'Food', 'Chai')
  await addSpend(page, '5', 'Food')
  await expectSaved(page)
  await openHistory(page)
  await expect(page.getByTestId('day-total')).toHaveText('₹185') // The heading shows before the spends do.
}

test('spends are grouped by day with totals', async ({ page }) => {
  await withThreeSpends(page)
  const today = page.getByRole('region', { name: 'Today' })
  await expect(today.getByTestId('day-total')).toHaveText('₹185')
  await expect(today.getByRole('listitem')).toHaveCount(3)
  await expect(today.getByRole('listitem').first()).toContainText('Cash')
})

test('search finds a note or category, in capitals or not, and survives a reload', async ({ page }) => {
  await withThreeSpends(page)
  await page.getByLabel('Search your spending').fill('AUTO')
  await expect(page.getByText('Chai')).toHaveCount(0)
  await expect(page.getByText('Auto to the station')).toBeVisible()
  await expect(page).toHaveURL(/q=AUTO/)
  await reload(page)
  await expect(page.getByLabel('Search your spending')).toHaveValue('AUTO')
  await expect(page.getByText('Auto to the station')).toBeVisible()
  await expect(page.getByText('Chai')).toHaveCount(0)
  await page.getByLabel('Search your spending').fill('food')
  await expect(page.getByText('Chai')).toBeVisible()
  await expect(page.getByText('Auto to the station')).toHaveCount(0)
})

test('a filter shows one category', async ({ page }) => {
  await withThreeSpends(page)
  const filters = page.getByRole('group', { name: 'Category' })
  await filters.getByRole('button', { name: 'Travel' }).click()
  await expect(filters.getByRole('button', { name: 'Travel' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Chai')).toHaveCount(0)
  await expect(page.getByTestId('day-total')).toHaveText('₹120')
  await filters.getByRole('button', { name: 'All' }).click()
  await expect(page.getByText('Chai')).toBeVisible()
  await filters.getByRole('button', { name: 'Bills' }).click()
  await expect(page.getByText('Nothing matches. Try another shop name or choose All.')).toBeVisible()
})

test('Back from Add returns to History with the search in place', async ({ page }) => {
  await withThreeSpends(page)
  await page.getByLabel('Search your spending').fill('chai')
  await expect(page).toHaveURL(/q=chai/)
  await openAdd(page)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/\/history\?q=chai$/)
  await expect(page.getByLabel('Search your spending')).toHaveValue('chai')
})

test('a spend added from History shows there, even offline', async ({ page, context }) => {
  await withThreeSpends(page)
  await context.setOffline(true)
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await expect(page.getByText('Travel, waiting to sync')).toBeVisible()
  await expect(page.getByTestId('day-total')).toHaveText('₹265')
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByText('Home will open when you’re back online.')).toBeVisible()
  await context.setOffline(false)
  await expectSaved(page)
  await expect(page.getByTestId('day-total')).toHaveText('₹265')
})

test('Show older brings in earlier days', async ({ page }) => {
  await signIn(page, newEmail())
  const database = await databaseOf(page)
  const { data: categories } = await database.from('categories').select('id').order('position')
  const { error } = await database.from('spends').insert(Array.from({ length: 60 }, (_, i) => ({
    id: crypto.randomUUID(),
    category_id: categories![0].id,
    amount_paise: 1000,
    note: `Lunch ${i + 1}`,
    spent_on: new Date(Date.UTC(2026, 11, 20) - i * 86_400_000).toISOString().slice(0, 10),
  })))
  expect(error).toBeNull()
  await page.getByRole('link', { name: 'History' }).click()
  await expect(page.getByText('Lunch 50', { exact: true })).toBeVisible()
  await expect(page.getByText('Lunch 51', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Show older' }).click()
  await expect(page.getByText('Lunch 60', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Show older' })).toHaveCount(0)
})

test('a new person sees what goes here', async ({ page }) => {
  await signIn(page, newEmail())
  await openHistory(page)
  await expect(page.getByText('Your spending will show here.')).toBeVisible()
  await page.getByRole('button', { name: 'Add spending by hand' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('odd addresses are ignored', async ({ page }) => {
  await withThreeSpends(page)
  await page.goto('/history?category=nonsense&show=-5&q=a&q=b')
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible()
  await expect(page.getByText('That didn’t work')).toHaveCount(0)
})
