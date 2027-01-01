import { expect, test } from '@playwright/test'
import { newEmail, signIn } from './helpers/mail'
import { addSpend, expectSaved, message, openAdd, reload } from './helpers/spends'

test('a ₹120 cash spend shows on home at once, and stays', async ({ page }) => {
  await signIn(page, newEmail())
  await page.getByRole('button', { name: 'Add spending by hand' }).click()
  for (const key of ['1', '2', '0']) await page.getByRole('button', { name: key, exact: true }).click()
  await page.getByRole('button', { name: 'Travel' }).click()
  await expect(page.getByRole('button', { name: 'Travel', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('What was it for? (optional)').fill('Auto to the station')
  await page.getByRole('button', { name: 'Add ₹120 to Travel' }).click()

  await expect(message(page, 'Added ₹120 to Travel')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Latest' })).toBeVisible()
  await expect(page.getByText('Auto to the station')).toBeVisible()
  await expect(page.getByText('Today, Travel')).toBeVisible()
  await expect(page.getByTestId('spent')).toHaveText('₹120')
  await expectSaved(page)
  await reload(page)
  await expect(page.getByText('Auto to the station')).toHaveCount(1)
  await expect(page.getByTestId('spent')).toHaveText('₹120')
})

test('Undo takes the spend back', async ({ page }) => {
  await signIn(page, newEmail())
  await addSpend(page, '45', 'Food', 'Chai')
  await expectSaved(page)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Your first payment goes here')).toBeVisible()
  await expectSaved(page)
  await reload(page)
  await expect(page.getByText('Your first payment goes here')).toBeVisible()
  await expect(page.getByText('₹0')).toBeVisible()
})

test('an empty amount explains', async ({ page }) => {
  await signIn(page, newEmail())
  await openAdd(page)
  await expect(page.getByRole('heading', { name: 'Add spending' })).toBeFocused()
  await page.getByRole('button', { name: 'Enter an amount' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Type an amount first.')
})

test('the phone’s Back button closes the Add screen', async ({ page }) => {
  await signIn(page, newEmail())
  await openAdd(page)
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Add spending', exact: true })).toBeFocused()
})

test('Cancel works when the page was opened on the Add screen', async ({ page }) => {
  await signIn(page, newEmail())
  await page.goto('/?add')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL('/')
})

test('a keyboard works on a laptop', async ({ page }) => {
  await signIn(page, newEmail())
  await openAdd(page)
  await expect(page.getByRole('heading', { name: 'Add spending' })).toBeFocused()
  for (const key of ['2', '5', '0', 'Backspace', 'Enter']) await page.keyboard.press(key)
  await expect(message(page, 'Added ₹25 to Food')).toBeVisible()
  await expect(page.getByText('Cash')).toBeVisible()
})

test('digits typed in the note stay in the note', async ({ page }) => {
  await signIn(page, newEmail())
  await openAdd(page)
  await page.getByRole('button', { name: '7', exact: true }).click()
  await page.getByLabel('What was it for? (optional)').pressSequentially('Bus 42')
  await page.keyboard.press('Enter')
  await expect(message(page, 'Added ₹7 to Food')).toBeVisible()
  await expect(page.getByText('Bus 42')).toBeVisible()
})

test('two people never see each other’s spending', async ({ browser }) => {
  const [asha, ravi] = await Promise.all(
    [0, 1].map(async () => {
      const page = await (await browser.newContext()).newPage()
      await signIn(page, newEmail())
      return page
    }),
  )
  await addSpend(asha, '500', 'Shopping', 'Secret gift')
  await expectSaved(asha)
  await ravi.reload()
  await expect(ravi.getByText('Your first payment goes here')).toBeVisible()
  await expect(ravi.getByText('Secret gift')).toHaveCount(0)
})

test('the Add screen fits a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await signIn(page, newEmail())
  await openAdd(page)
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: '9', exact: true }).click()
  await expect(page.getByText('₹9,99,999', { exact: true })).toBeVisible()
  const dialog = page.getByRole('dialog')
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await expect(page.getByRole('button', { name: 'Add ₹9,99,999 to Food' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Add ₹9,99,999 to Food' }).click()
  await expect(dialog).toHaveCount(0)
})
