# Add and See Spending Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person can add a ₹120 cash spend in a few taps, see it at once on Home and in History, and find, correct or delete it later.

**Architecture:** Two new tables, `categories` and `spends`, are private to each person through row-level security. New spends go into a small outbox on the phone first, so they show at once and survive a lost connection, and a server action then saves them. Each spend gets its id on the phone, so saving the same one twice counts once. The Add screen is drawn by the signed-in layout without asking the server, so it opens while offline.

**Tech Stack:** As plan 1. No new packages.

**Spec:** [Short design](https://claude.ai/artifact/NkGRVyrRiC5pA2abjuRsLt), the Add, History, Home, Offline and Not saved [screens](https://claude.ai/artifact/GWQi7zJwexKm6nQ7LSa3yq), and "How the app should feel" in the [build plan](https://claude.ai/artifact/4inc7LeeL17TYQMAQnoYnS).

## Where this differs from the approved screens

1. **Edit button in History.** The screens only let you move a spend to another category or delete it. A wrong amount or date also needs fixing, so each opened spend gets an Edit button. It opens the Add screen filled in, with a date field.
2. **Only the tabs that work.** The bottom bar shows Home, History and the orange Add button. To sort and Budget join it in the plans that build them.
3. **Home stays simple.** It shows the month's total and the latest four spends. The category stack, what is left and the daily amount are plan 3. "Export spreadsheet" is plan 4.

## Open questions this plan does not depend on

- **Can people change their categories?** Each person gets their own list of six from the start. If yes, a later plan adds only a screen.
- **What counts as spending?** Everything typed by hand counts. Card bills, transfers and refunds only matter once bank emails arrive, in plan 5.

## Global Constraints

- Every constraint in plan 1 still applies: colours by role, Anek Latin, 4.5:1 contrast, 44px targets, 16px inputs, `getClaims()`, no secret key.
- New colour variables, day then night: `--line` `#DEDEDE` / `#333333`, `--field` `#7A7A7A` / `#808080`, `--key` `#EFEFEF` / `#242424`, `--pill` `#E6E6E6` / `#333333`, `--bar-offline` `#E6E6E6` / `#333333`, `--bar-failed` `#FFD9D2` / `#6B2430`.
- Money is stored as whole paise in an integer, never as a decimal. The keypad takes whole rupees, up to 6 digits (₹9,99,999).
- Amounts use Indian grouping: `₹1,23,456`. Paise show only when there are some: `₹99.50`.
- A spend's date is the calendar date in the person's `time_zone` at the moment they press Add, not when it reaches the server.
- Default categories, in order: Food, Bills, Groceries, Shopping, Travel, Other.
- A note is optional, at most 80 characters. A spend without one shows as "Cash".
- Deleting and moving happen at once with an 8 second Undo and no confirmation box. The timer stops while the message has focus or the pointer is over it.
- Switching tabs has no animation. Keypad keys have only the press effect.
- Deleted spends are really deleted. Undo puts back the copy held on the phone.

## Review Focus

1. Saving succeeds but the reply is lost, so the phone sends it again: it counts once. Tests in Tasks 1 and 4.
2. A spend added at 12:30 am in India belongs to the new day, though it is still the previous day in UTC. Test in Task 2.
3. Searching for `50%` or `a_b` finds exactly that text, not everything. Test in Task 1.
4. Closing the app before a spend is saved does not lose it, and someone else signing in on that phone never sees it. Test in Task 4.
5. Pressing the phone's Back button on the Add screen returns to where you were, and does not leave the app. Tests in Tasks 3 and 5.

## File Structure

| File | Responsibility |
|---|---|
| `supabase/migrations/<timestamp>_spends.sql` | Both tables, their privacy rules, and the two read functions |
| `lib/money.ts`, `lib/keypad.ts` | Show paise as rupees; turn key presses into an amount |
| `lib/dates.ts` | Today in a time zone, month range, day headings |
| `lib/ranks.ts` | Which category is biggest this month, for the colours |
| `lib/spends/types.ts`, `lib/spends/input.ts` | The `Spend` shape; check what the browser sends |
| `lib/spends/read.ts`, `lib/spends/actions.ts` | Load spends; save, change and delete them |
| `lib/spends/outbox.ts` | Spends waiting on this phone |
| `app/(app)/layout.tsx`, `shell.tsx`, `shell.module.css` | Bottom bar, Undo message, offline bar, and the Add screen on top |
| `app/(app)/spend-form.tsx`, `spend-form.module.css` | The Add and Edit screen |
| `app/(app)/spend-row.tsx` | One spend, used by Home and History |
| `app/(app)/page.tsx` | Home: empty, or total and latest |
| `app/(app)/history/page.tsx`, `history.tsx`, `loading.tsx`, `history.module.css` | History |

---

### Task 1: Private categories and spends

**Files:**
- Create: `supabase/migrations/<timestamp>_spends.sql`
- Test: `supabase/tests/database/spends.test.sql`

**Interfaces:**
- Produces:
  - `public.categories (id uuid, user_id uuid, name text, position smallint)`. Name is 1 to 20 characters and unique per person. People can read their own and, in this plan, not change them.
  - `public.spends (id uuid primary key, user_id uuid default auth.uid(), category_id uuid, amount_paise integer, note text default '', spent_on date, created_at timestamptz default now())`.
  - `public.spent_by_category(first_day date, last_day date) returns table (category_id uuid, paise bigint)`.
  - `public.find_spends(search text, in_category uuid, at_least integer) returns table (id uuid, category_id uuid, amount_paise integer, note text, spent_on date, created_at timestamptz, more boolean)`, newest first.

- [ ] **Step 1: Write the failing pgTAP tests** with Asha and Ravi, as in `profiles.test.sql`.

```sql
select results_eq('select name from public.categories order by position',
  array['Food','Bills','Groceries','Shopping','Travel','Other'], 'a new account starts with six categories');
select is_empty('select 1 from public.spends where user_id = ''<ravi id>''', 'Asha cannot see Ravi''s spends');
select throws_ok($$insert into public.spends (id, category_id, amount_paise, spent_on)
  values (gen_random_uuid(), '<ravi food id>', 12000, '2027-01-01')$$, '23503'); -- Ravi's category
select throws_ok($$insert into public.spends (id, user_id, category_id, amount_paise, spent_on)
  values (gen_random_uuid(), '<ravi id>', '<asha food id>', 12000, '2027-01-01')$$, '42501');
select throws_ok('<insert with amount_paise 0>', '23514');
select is_empty('<update, then delete, of Ravi''s spend returning id>');
-- The same id saved twice with "on conflict (id) do nothing" leaves one row.
-- find_spends('50%', null, 50) returns only the note "50% off shoes", and find_spends('a_b', null, 50) only "a_b cables", not "aXb"; find_spends('food', ...) matches the category name.
-- find_spends('', null, 2) with three spends on the newest day returns all three, and more = true when older days exist.
-- spent_by_category adds up only the given days and only Asha's rows.
-- Deleting Asha's auth.users row removes her categories and spends. anon gets 42501 on both tables and both functions.
```

- [ ] **Step 2: Run** `npm run test:db`. Expected: FAIL, relation `public.categories` does not exist.
- [ ] **Step 3: Write the migration.**
  - `spends (category_id, user_id)` references `categories (id, user_id)` with the default `no action`, so a spend can't use someone else's category and deleting an account still works. Both tables reference `auth.users on delete cascade`.
  - Checks: `amount_paise between 1 and 99999999`, `char_length(note) <= 80`, `spent_on >= '2000-01-01'`. Index `(user_id, spent_on desc, created_at desc)`.
  - Revoke everything from `anon` and `authenticated`, then grant to `authenticated`: `select` on both tables; on `spends`, `delete`, `insert (id, category_id, amount_paise, note, spent_on, created_at)` and `update (category_id, amount_paise, note, spent_on)`. Policies compare `(select auth.uid()) = user_id`.
  - Replace `handle_new_user()` so that it also adds the six categories, and add them for accounts that already exist.
  - Both functions are `stable`, `security invoker`, `set search_path = ''`, and only `authenticated` may run them. `find_spends` matches with `position(lower(search) in lower(...)) > 0` on the note and category name, so `%` and `_` are ordinary characters. It always returns whole days: it takes the date of the `at_least`-th match and returns every match on or after it, and `more` says whether earlier matches exist.
- [ ] **Step 4: Run** `npx supabase db reset && npm run test:db`. Expected: PASS, including plan 1's 7 tests. Then `npx supabase db advisors --local`. Expected: no issues.
- [ ] **Step 5: Commit** as `feat: add private categories and spends`.
- [ ] **Step 6: Before merging, update the online database.** The online project `money-tracker` (Mumbai) already has plan 1's migration, recorded under the same version as the file. Apply this one with the owner's go-ahead, record it under its file's version, and check the security advisors show nothing. It must be in place before the new website code goes live.
- [ ] **Step 7: Keep the website's server next to the database.** Add `vercel.json` with `{ "regions": ["bom1"] }`, because Vercel otherwise runs it in the United States.

### Task 2: Amounts, dates and ranks

**Files:**
- Create: `lib/money.ts`, `lib/keypad.ts`, `lib/dates.ts`, `lib/ranks.ts`, `lib/spends/types.ts`, `lib/spends/input.ts`
- Modify: `lib/month.ts` moves into `lib/dates.ts`, with its test
- Test: `tests/unit/money.test.ts`, `keypad.test.ts`, `dates.test.ts`, `ranks.test.ts`, `spend-input.test.ts`

**Interfaces:**
- Produces: `formatPaise(paise: number): string`; `pressKey(typed: string, key: string): string`; `dateIn(timeZone: string, now: Date): string` (`YYYY-MM-DD`); `monthRange(day: string): { first: string; last: string }`; `dayHeading(day: string, today: string): string`; `shortDay(day: string, today: string): string`; `rankCategories(totals: { category_id: string; paise: number }[], categories: Category[]): Map<string, number>`; `type Category = { id: string; name: string }`; `type Spend = { id: string; category_id: string; amount_paise: number; note: string; spent_on: string; created_at: string }`; `parseSpend(raw: unknown): Spend | null`.

- [ ] **Step 1: Write the failing tests**

```ts
expect(formatPaise(12345600)).toBe('₹1,23,456')
expect(formatPaise(9950)).toBe('₹99.50')
expect(pressKey('', '0')).toBe('')          // no leading zero
expect(pressKey('12', '00')).toBe('1200')
expect(pressKey('99999', '00')).toBe('999990') // never more than six digits
expect(pressKey('12', 'del')).toBe('1')
expect(dateIn('Asia/Kolkata', new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-01')
expect(dateIn('Not/AZone', new Date('2026-12-31T19:00:00Z'))).toBe('2027-01-01')
expect(monthRange('2028-02-10')).toEqual({ first: '2028-02-01', last: '2028-02-29' })
expect(dayHeading('2027-01-01', '2027-01-01')).toBe('Today')
expect(dayHeading('2026-12-31', '2027-01-01')).toBe('Yesterday')
expect(dayHeading('2026-12-24', '2026-12-26')).toBe('Thursday 24 December')
expect(dayHeading('2026-12-24', '2027-01-01')).toBe('Thursday 24 December 2026')
expect(shortDay('2026-12-24', '2026-12-26')).toBe('24 December')
// rankCategories: the biggest is 1; ties and unused categories follow list order; nothing goes past 6.
// parseSpend: trims the note; returns null for a bad uuid, 0, 1.5, an 81-character note, or '2027-02-30'.
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Treat `YYYY-MM-DD` as a calendar date in UTC, so a laptop's own time zone never shifts it.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** as `feat: add money, date and category rules`.

### Task 3: Add a spend

**Files:**
- Create: `lib/spends/read.ts`, `lib/spends/actions.ts`, `app/(app)/layout.tsx`, `shell.tsx`, `shell.module.css`, `spend-form.tsx`, `spend-form.module.css`, `spend-row.tsx`
- Modify: `app/(app)/page.tsx`, `home.module.css`, `loading.tsx`, `app/globals.css`, `tests/e2e/home.spec.ts`
- Test: `tests/e2e/add.spec.ts`, `tests/e2e/helpers/spends.ts`

**Interfaces:**
- Consumes: everything in Tasks 1 and 2.
- Produces:
  - In `read.ts`: `getPerson(): Promise<{ id: string; email: string; timeZone: string; categories: Category[] }>`, which redirects to `/login` when signed out; `findSpends(search: string, categoryId: string | null, atLeast: number): Promise<{ spends: Spend[]; more: boolean }>`; `monthTotals(today: string): Promise<{ category_id: string; paise: number }[]>`.
  - In `actions.ts`: `saveSpend(raw: unknown)`, `changeSpend(raw: unknown)` and `deleteSpend(id: string)`, each `Promise<{ ok: boolean }>`.
  - `useShell(): { say(text: string, undo?: () => void): void; openAdd(): void; openEdit(spend: Spend): void; waiting: Spend[] }`. `waiting` stays empty until Task 4.
  - Test helper `addSpend(page: Page, rupees: string, category: string, note?: string): Promise<void>`.

- [ ] **Step 1: Write the failing browser tests**

```ts
test('a ₹120 cash spend shows on home at once', async ({ page }) => {
  await signIn(page, newEmail())
  await page.getByRole('button', { name: 'Add spending by hand' }).click()
  for (const key of ['1', '2', '0']) await page.getByRole('button', { name: key, exact: true }).click()
  await page.getByRole('button', { name: 'Travel' }).click()
  await page.getByLabel('What was it for? (optional)').fill('Auto to the station')
  await page.getByRole('button', { name: 'Add ₹120 to Travel' }).click()
  await expect(page.getByRole('status')).toContainText('Added ₹120 to Travel')
  await expect(page.getByRole('heading', { name: 'Latest' })).toBeVisible()
  await expect(page.getByText('Auto to the station')).toBeVisible()
  await expect(page.getByText('Today, Travel')).toBeVisible()
})
// 'Undo takes the spend back': home shows the empty wallet and ₹0 again, also after a reload.
// 'an empty amount explains': pressing "Enter an amount" shows "Type an amount first." and stays on the screen.
// 'Back closes the Add screen': page.goBack() from Add shows Home at `/`, still signed in.
// 'a keyboard works on a laptop': typing 2, 5, 0, Backspace, Enter outside the note adds ₹25.
// 'a spend without a note shows as Cash'.
// 'two people never see each other’s spending': two browser contexts.
// Fits 360px wide, and at 360 by 640 the Add button can be reached by scrolling.
```

- [ ] **Step 2: Run** `npm run test:e2e -- add`. Expected: FAIL, no "Add spending by hand" button.
- [ ] **Step 3: Implement the server side.** Every action calls `getClaims()` and `parseSpend` first, and the database rules are the second lock. `saveSpend` uses `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`.
- [ ] **Step 4: Implement the shell and Add screen.**
  - The Add screen opens with `window.history.pushState(null, '', '?add')` and closes with Back, read through `useSearchParams`. Next.js supports this without a request to the server. If the page was opened directly at `?add`, Cancel goes to the page underneath instead of Back. Opening it must not lose the scroll position of the screen underneath.
  - Follow the approved Add screen: large amount, category chips with `aria-pressed` and the first one chosen, note, a 3 by 4 keypad ending `00`, `0`, `Delete last digit`, then a main button reading "Enter an amount" or "Add ₹120 to Travel". Cancel sits at the top right.
  - Focus moves to the "Add spending" heading on opening, and back to the button that opened it on closing.
  - Home with no spends ever keeps the empty wallet, with "Add the first one by hand." and the button. Otherwise it shows the month as its heading, "Spent so far" with the month's total, and "Latest" with four spends. The bottom bar has Home and the Add button; Task 5 adds History. Email and Sign out stay at the foot.
  - `spend-row.tsx` shows the colour swatch (`aria-hidden`, coloured by rank), note or "Cash", a second line, and the amount.
- [ ] **Step 5: Run** `npm run test:e2e`. Expected: PASS, with plan 1's home test changed to the new wording.
- [ ] **Step 6: Commit** as `feat: add spending by hand`.

### Task 4: Nothing gets lost offline

**Files:**
- Create: `lib/spends/outbox.ts`
- Modify: `app/(app)/shell.tsx`, `shell.module.css`, `page.tsx`, `spend-row.tsx`
- Test: `tests/unit/outbox.test.ts`, `tests/e2e/offline.spec.ts`

**Interfaces:**
- Consumes: `saveSpend`, `deleteSpend`, `useShell`.
- Produces: `type Waiting = { spend: Spend; sent: boolean; cancelled: boolean }`; `loadOutbox(userId: string): Waiting[]`; `storeOutbox(userId: string, items: Waiting[]): void`; `mergeSpends(saved: Spend[], waiting: Waiting[]): Spend[]`; `cancel(items: Waiting[], id: string): Waiting[]`.

- [ ] **Step 1: Write the failing unit tests**

```ts
// Storage key is `outbox:${userId}`, and another person's items are never returned.
// loadOutbox returns [] for missing, broken or blocked storage, and drops items that parseSpend rejects.
// mergeSpends: an id present in both appears once; order is newest day first, then newest created_at.
// cancel: an item never sent is removed; one that was sent is kept as cancelled, because it may have been saved.
```

- [ ] **Step 2: Write the failing browser tests**

```ts
test('adding offline shows the spend, then saves it', async ({ page, context }) => {
  await signIn(page, newEmail())
  await context.setOffline(true)
  await addSpend(page, '80', 'Travel', 'Auto rickshaw')
  await expect(page.getByText('Today, waiting to sync')).toBeVisible()
  await expect(page.getByText('You’re offline')).toBeVisible()
  await context.setOffline(false)
  await expect(page.getByText('Today, Travel')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Auto rickshaw')).toHaveCount(1)
})
// 'a lost reply does not count twice': let the first save reach the server but abort its reply; the total is ₹80, not ₹160.
// 'a failed save says what and offers Try again': block saves while online; after the quiet retries,
//   "₹80 for Auto rickshaw isn’t saved online" and "It’s still safe on this phone." appear. Unblock, press Try again, and it saves.
// 'closing the app keeps the spend': add while blocked, close the page, unblock, open again; it saves by itself.
// 'another person on the same phone does not see it': add while blocked, sign out, sign in as someone else; then the first person again, and it saves.
// 'Undo while offline' leaves nothing behind after reconnecting.
```

- [ ] **Step 3: Run** `npm test -- outbox` and `npm run test:e2e -- offline`. Expected: FAIL.
- [ ] **Step 4: Implement.** Pressing Add stores the spend and returns Home straight away, and the shell then saves items one at a time, oldest first. It tries again after 2 and 8 seconds, then shows the failed bar. It also tries when the phone comes back online, when the app opens, and on Try again. After a save, refresh the page data and drop the item only once the new data has arrived, so the row never flickers. A cancelled item calls `deleteSpend`. Waiting spends count in the total. Offline bar: "You’re offline" and "Keep adding. It will sync when you’re back."
- [ ] **Step 5: Run both again.** Expected: PASS.
- [ ] **Step 6: Commit** as `feat: keep spends safe while offline`.

### Task 5: History with search and filters

**Files:**
- Create: `app/(app)/history/page.tsx`, `history.tsx`, `loading.tsx`, `history.module.css`
- Test: `tests/e2e/history.spec.ts`

**Interfaces:**
- Consumes: `findSpends`, `mergeSpends`, `dayHeading`, `spend-row.tsx`.
- Produces: `/history?q=<text>&category=<id>&show=<number>`; `HistoryList({ spends, more, today, categories, ranks })`.

- [ ] **Step 1: Write the failing tests**

```ts
// 'spends are grouped by day with totals': "Today" with ₹180 for ₹120 and ₹60.
// 'search finds a note or category, in capitals or not': "AUTO" keeps the auto and hides the chai.
// 'a filter shows one category': the Travel chip has aria-pressed="true".
// 'nothing found explains': "Nothing matches. Try another shop name or choose All."
// 'search and filter survive a reload'.
// 'Show older brings in earlier days': 60 spends on different days, added through the API as that person; 50 show, then 60.
// 'Back from Add returns to History' with the search still in place.
// 'a new person sees what goes here': "Your spending will show here." and an Add spending button.
```

- [ ] **Step 2: Run** `npm run test:e2e -- history`. Expected: FAIL, `/history` is not found.
- [ ] **Step 3: Implement.** Add the History tab to the bottom bar, and a "See all" link beside "Latest" on Home. Typing updates the address 250ms after the last key with `router.replace`, and the old list stays visible until the new one arrives. The search field is labelled "Search your spending", with the placeholder "Search a shop or note". `show` goes up by 50 from 50 to 950, under Supabase's limit of 1,000 rows per request. After that, the button becomes "Search to find older spending." Waiting spends appear unless they don't match the search or filter.
- [ ] **Step 4: Run again.** Expected: PASS.
- [ ] **Step 5: Commit** as `feat: add history with search and filters`.

### Task 6: Move, edit and delete

**Files:**
- Modify: `app/(app)/history/history.tsx`, `history.module.css`, `app/(app)/spend-form.tsx`, `shell.tsx`
- Test: `tests/e2e/change.spec.ts`, `tests/e2e/accessibility.spec.ts`

**Interfaces:**
- Consumes: `changeSpend`, `deleteSpend`, `saveSpend`, `useShell`.
- Produces: the finished plan 2.

- [ ] **Step 1: Write the failing tests**

```ts
// 'move to another category': open the row (aria-expanded), press Groceries; "Moved to Groceries"; Undo puts it back.
// 'edit the amount, note and date': ₹120 becomes ₹150 yesterday; it moves under "Yesterday", also after a reload.
// 'a future date is refused': "Choose today or an earlier date."
// 'delete, then undo': the row goes at once, "Auto to the station deleted"; Undo returns it to the same place, also after a reload.
// 'a failed delete puts the row back': "Couldn’t delete Auto to the station. Check your connection and try again."
// 'a waiting spend cannot be opened yet': its row is not a button.
// axe, light and dark: Home with spends, Add, Edit, History with a row open, the offline bar and the failed bar.
```

- [ ] **Step 2: Run** `npm run test:e2e -- change accessibility`. Expected: FAIL.
- [ ] **Step 3: Implement.** Changes show at once with `useOptimistic`, and go back with a message if the server says no. Undoing a delete calls `saveSpend` with the original row, including `created_at`. Edit uses `?edit=<id>`, the title "Edit spending", a "Date" field (`type="date"`, `max` today) and the button "Save changes". Each action returns focus to something sensible: the next row after a delete, and the same row after a move or edit.
- [ ] **Step 4: Run every check:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:db`, `npm run test:e2e`. Expected: PASS.
- [ ] **Step 5: Look at the result.** Compare Home, Add, History and both bars with the approved screens, in light and dark, at 360px, 390px and 1280px wide.
- [ ] **Step 6: Update the README's "So far you can" line, then commit** as `feat: move, edit and delete spending`.

## Known limits

- **Opening the app while offline** still needs a connection, until plan 4 makes it installable. Adding works when the connection drops while the app is open.
- **Paise can't be typed.** Bank emails will bring them in exactly, and the database already holds them.
- **A spend always starts as today's.** To record yesterday's, add it and then change its date with Edit.
