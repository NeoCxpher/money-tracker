# Setup and Sign-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A person can open the app at a private web link, sign in with a code sent to their email, and see their own empty home screen.

**Architecture:** A Next.js App Router website with Supabase for accounts and data. Sign-in runs in server actions, and `proxy.ts` refreshes the session and guards every private page. Postgres row-level security keeps each person's rows private, whatever the website code does.

**Tech Stack:** Next.js 16.5, React 19.3, TypeScript 6.0, CSS Modules, `@supabase/ssr` 0.12, `@supabase/supabase-js` 2.121, Vitest 5, Playwright 1.66, `@axe-core/playwright` 4.14, Supabase CLI 3.8 (needs Docker), Node 22.

**Spec:** [Short design](https://claude.ai/artifact/NkGRVyrRiC5pA2abjuRsLt), [screens](https://claude.ai/artifact/GWQi7zJwexKm6nQ7LSa3yq), and "How the app should feel" in the [build plan](https://claude.ai/artifact/4inc7LeeL17TYQMAQnoYnS).

## Two changes from the approved screens and build plan

1. **Email code instead of an email link.** On iPhone, an app added to the home screen has its own separate storage. An email link opens in Safari, so it would sign in Safari and leave the app signed out. Typing a six-digit code signs in the app itself.
2. **A private web link now, not in plan 4.** Without it, plan 1 cannot be tried on a phone. Plan 4 keeps the home screen install, the spreadsheet export and the final web address.

## Global Constraints

- Colours by role, each as a CSS variable. The night set applies under `prefers-color-scheme: dark`, with no switch inside the app:

  | Variable | Day | Night | Used for |
  |---|---|---|---|
  | `--page` | `#FFFFFF` | `#000000` | Every screen's background |
  | `--ink` | `#000000` | `#FFFFFF` | Text and outlines |
  | `--muted` | `#5E5E5E` | `#ABABAB` | Secondary text |
  | `--accent` | `#FF7A1A` | `#FF7A1A` | Biggest category, budget bar, To sort count, Add button. Nothing else |
  | `--on-accent` | `#000000` | `#000000` | Text and icons on the accent |
  | `--action` | `#000000` | `#FFFFFF` | Main buttons |
  | `--on-action` | `#FFFFFF` | `#000000` | Text on main buttons |
  | `--control` | `#EFEFEF` | `#2A2A2A` | Filled inputs, chips |
  | `--pocket` | `#000000` | `#2A2A2A` | "Spent so far" panel |
  | `--pocket-text` | `#C9C9C9` | `#C9C9C9` | Secondary text in the panel |
  | `--track` | `#4A4A4A` | `#484848` | Empty part of the budget bar |
  | `--error` | `#B3261E` | `#FF9C8F` | Error text |

- Category strips are coloured by rank: the biggest is `--accent`, then `#A6A6A6`, `#B8B8B8`, `#C8C8C8`, `#D8D8D8`, `#E6E6E6`, both day and night, always with black text and the category name. Budget screen bars use `--accent` for the biggest category and `--ink` for the rest, because pale greys vanish against the bar's track.
- Typeface: Anek Latin, variable, with the width axis. Large figures and headings use `font-stretch` 80% to 88%.
- Text contrast at least 4.5:1. Touch targets at least 44px. Inputs at least 16px. Font sizes are in `rem`, so text follows the browser's text size setting.
- Press feedback `scale(.97)` over 140ms. Other movement stays under 300ms and is off under `prefers-reduced-motion`.
- Rupees and English only. The default time zone is `Asia/Kolkata`.
- Wording is sentence case, and errors say what happened and what to do next.
- Never commit keys. Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are used, and the secret key is not needed in this plan.
- Server code checks identity with `supabase.auth.getClaims()`, never `getSession()`.
- TypeScript stays on 6.0, because `eslint-config-next` 16.5 does not accept 6.1 or later.

## Review Focus

1. A code pasted with spaces (`123 456`) signs the person in. Test in Task 4.
2. An email typed as ` Asha@Example.com ` reaches the same account as `asha@example.com`. Test in Task 4.
3. A wrong or expired code keeps the person on the code step, with a clear message and their email kept. Test in Task 4.
4. Asking for a second code within 60 seconds says to wait, and does not lose the code step. Test in Task 4.
5. A signed-out person opening a private page goes to sign-in, and a signed-in person opening sign-in goes home. Test in Task 3 and Task 5.

## File Structure

| File | Responsibility |
|---|---|
| `app/layout.tsx`, `app/globals.css` | Page shell, font, colours, press and focus styles |
| `app/login/page.tsx`, `login-form.tsx`, `login.module.css` | Sign-in screen with its email and code steps |
| `app/login/actions.ts` | Server actions that send and check codes |
| `app/(app)/page.tsx`, `loading.tsx`, `home.module.css` | Signed-in home, empty for now, and its loading outline |
| `app/(app)/actions.ts` | Sign out |
| `lib/auth/input.ts`, `lib/auth/messages.ts` | Clean up typed input; turn error codes into wording |
| `lib/auth/routes.ts` | Decide where a visitor should be sent |
| `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `proxy.ts` | Supabase connection and session guard |
| `supabase/` | Local settings, email templates, migrations, database tests |
| `tests/unit/`, `tests/e2e/` | Vitest and Playwright tests |
| `.github/workflows/ci.yml` | Runs every check on each pull request |

---

### Task 1: Project shell with the app's look

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `.env.example`
- Create: `app/layout.tsx`, `app/globals.css`, `app/login/page.tsx`, `app/login/login.module.css`
- Create: `.github/workflows/ci.yml`
- Test: `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: the CSS variables in the Global Constraints table, plus `--ease-out`; npm scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`, `test:db`.

- [ ] **Step 1: Scaffold** with the versions in Tech Stack, no Tailwind. `.gitignore` covers `.env*` except `.env.example`, which lists the two variable names with empty values.
- [ ] **Step 2: Write the failing test**

```ts
test('sign-in page has the app look', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('See where your money goes')
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toContain('Anek Latin')
})
test('follows the phone into dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/login')
  await expect(page.locator('main')).toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await expect(page.locator('main')).toHaveCSS('color', 'rgb(255, 255, 255)')
})
test('fits a 360px phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('/login')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})
```

- [ ] **Step 3: Run it** with `npm run test:e2e -- shell`. Expected: FAIL, heading not found.
- [ ] **Step 4: Implement the shell.** Load the font with `Anek_Latin({ subsets: ['latin'], axes: ['wdth'] })` from `next/font/google`. The page shows the heading, "Your bank's payment emails fill it in. You just tap a category.", and the example wallet: Food ₹8,460, Groceries ₹6,240, Travel ₹3,180, Spent so far ₹17,880. Food uses the accent and the other two use the next two greys. The example is one `role="img"` with a full label.
- [ ] **Step 5: Run it again.** Expected: PASS.
- [ ] **Step 6: Add CI** that runs `lint`, `typecheck`, `test`, `build`, then `supabase start`, `test:db` and `test:e2e`, on every pull request.
- [ ] **Step 7: Commit** as `feat: add project shell and sign-in page look`.

### Task 2: Private profile for each account

**Files:**
- Create: `supabase/config.toml` (from `supabase init`), `supabase/migrations/<timestamp>_profiles.sql`
- Test: `supabase/tests/database/profiles.test.sql`

**Interfaces:**
- Produces: table `public.profiles (id uuid primary key references auth.users on delete cascade, time_zone text not null default 'Asia/Kolkata', created_at timestamptz not null default now())`. A row is created automatically for each new account.

- [ ] **Step 1: Write the failing pgTAP test.** Insert two rows into `auth.users`, Asha and Ravi, then act as Asha by setting `role authenticated` and `request.jwt.claims`.

```sql
select results_eq('select id from public.profiles', array['<asha id>'::uuid], 'Asha sees only her own profile');
select is_empty($$update public.profiles set time_zone = 'UTC' where id = '<ravi id>' returning id$$, 'Asha cannot change Ravi''s profile');
select throws_ok($$insert into public.profiles (id) values ('<ravi id>')$$, '42501');
-- then as role anon:
select throws_ok('select * from public.profiles', '42501');
```

- [ ] **Step 2: Run it** with `supabase start && npm run test:db`. Expected: FAIL, relation `public.profiles` does not exist.
- [ ] **Step 3: Write the migration.** Turn on row-level security and revoke everything from `anon`. Grant `select` and `update (time_zone)` to `authenticated`, with policies `using ((select auth.uid()) = id)` and the same `with check`. Add `public.handle_new_user()` as `security definer set search_path = ''`, fired after insert on `auth.users`, with execute revoked from `public`, `anon` and `authenticated`.
- [ ] **Step 4: Run it again** after `supabase db reset`. Expected: PASS, 4 tests.
- [ ] **Step 5: Commit** as `feat: add private profiles`.

### Task 3: Session guard

**Files:**
- Create: `lib/supabase/server.ts`, `lib/supabase/proxy.ts`, `proxy.ts`, `lib/auth/routes.ts`
- Test: `tests/unit/routes.test.ts`, `tests/e2e/guard.spec.ts`

**Interfaces:**
- Produces: `createClient(): Promise<SupabaseClient>` in `lib/supabase/server.ts`; `updateSession(request: NextRequest): Promise<NextResponse>`; `redirectFor(path: string, signedIn: boolean): '/login' | '/' | null`.

- [ ] **Step 1: Write the failing tests**

```ts
test.each([
  ['/', false, '/login'], ['/history', false, '/login'],
  ['/login', false, null], ['/login', true, '/'], ['/', true, null],
])('%s when signedIn=%s goes to %s', (path, signedIn, to) => {
  expect(redirectFor(path, signedIn)).toBe(to)
})
```
```ts
test('a signed-out visitor is sent to sign in', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL('/login')
})
```

- [ ] **Step 2: Run them** with `npm test -- routes` and `npm run test:e2e -- guard`. Expected: FAIL, `redirectFor` not found and no redirect.
- [ ] **Step 3: Implement** following Supabase's Next.js guide for `createServerClient` with `getAll` and `setAll`. Run nothing between creating the client and `getClaims()`. A redirect must carry over the refreshed cookies and the `cache-control`, `expires` and `pragma` headers from the Supabase response. The matcher skips `_next/static`, `_next/image` and image files.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit** as `feat: guard private pages`.

### Task 4: Sign in with an email code

**Files:**
- Create: `lib/auth/input.ts`, `lib/auth/messages.ts`, `app/login/actions.ts`, `app/login/login-form.tsx`, `supabase/templates/code.html`
- Modify: `app/login/page.tsx`, `supabase/config.toml`
- Test: `tests/unit/auth-input.test.ts`, `tests/unit/auth-messages.test.ts`, `tests/e2e/helpers/mail.ts`, `tests/e2e/sign-in.spec.ts`

**Interfaces:**
- Consumes: `createClient()` from Task 3.
- Produces: `cleanEmail(raw: string): string | null`; `cleanCode(raw: string): string | null`; `authMessage(code: string | undefined): string`; `type LoginState = { step: 'email' | 'code'; email: string; error: string | null }`; `sendCode` and `checkCode`, both `(prev: LoginState, form: FormData) => Promise<LoginState>`; test helpers `latestCode(email: string): Promise<string>` and `requestCode(page: Page, email: string): Promise<string>`.

- [ ] **Step 1: Write the failing unit tests**

```ts
expect(cleanEmail(' Asha@Example.com ')).toBe('asha@example.com')
expect(cleanEmail('asha@')).toBeNull()
expect(cleanCode('123 456')).toBe('123456')
expect(cleanCode('12345')).toBeNull()
expect(authMessage('otp_expired')).toBe('That code is wrong or has expired. Check it, or send a new one.')
expect(authMessage('over_email_send_rate_limit')).toBe('We just sent you a code. Wait a minute before asking for another.')
expect(authMessage(undefined)).toBe('We couldn’t reach sign-in. Check your connection and try again.')
```

- [ ] **Step 2: Write the failing browser tests.** `latestCode` reads the newest message for that address from the local Mailpit inbox at `http://127.0.0.1:54324` and returns its six digits. `requestCode` submits the email step and returns `latestCode` for the cleaned address. Each test uses a new random address.

```ts
test('signs in with a code pasted with a space', async ({ page }) => {
  const code = await requestCode(page, email)
  await page.getByLabel('Six-digit code').fill(`${code.slice(0, 3)} ${code.slice(3)}`)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
})
test('capitals and spaces in the email are cleaned up', async ({ page }) => {
  await requestCode(page, ` ${email.toUpperCase()} `)
  await expect(page.getByText(email, { exact: true })).toBeVisible()
})
test('a wrong code keeps the email and explains', async ({ page }) => {
  await expect(page.getByRole('alert')).toHaveText('That code is wrong or has expired. Check it, or send a new one.')
  await expect(page.getByText(email)).toBeVisible()
})
test('a second code within a minute says to wait', async ({ page }) => {
  await expect(page.getByRole('alert')).toContainText('Wait a minute')
  await expect(page.getByLabel('Six-digit code')).toBeVisible()
})
```

- [ ] **Step 3: Run them** with `npm test -- auth` and `npm run test:e2e -- sign-in`. Expected: FAIL.
- [ ] **Step 4: Set up the email.** Point both the magic link and the confirm sign-up templates at `supabase/templates/code.html`, subject "Your Money tracker code". It shows `{{ .Token }}` and "It works for 10 minutes. If you didn't ask for it, ignore this email.", with no link. Set code expiry to 600 seconds and `max_frequency` to `"5s"` locally, so tests stay quick. The online project keeps 60 seconds.
- [ ] **Step 5: Implement.** For now `/` only needs to load for a signed-in person, and Task 5 builds it. `sendCode` calls `signInWithOtp({ email })`. `checkCode` calls `verifyOtp({ email, token, type: 'email' })`, then `redirect('/')`. The form uses `useActionState`, and buttons are disabled only while a request is running. Wording: "Email address", "Email me a code", "Six-digit code", "Sign in", "Send a new code", "Use a different email". The code field has `inputmode="numeric"` and `autocomplete="one-time-code"`. Focus moves to the code field on step two, and to the field in error after a failure.
- [ ] **Step 6: Run them again.** Expected: PASS.
- [ ] **Step 7: Commit** as `feat: sign in with an email code`.

### Task 5: Your own empty home, and signing out

**Files:**
- Create: `app/(app)/page.tsx`, `app/(app)/loading.tsx`, `app/(app)/home.module.css`, `app/(app)/actions.ts`
- Test: `tests/e2e/home.spec.ts`, `tests/e2e/accessibility.spec.ts`

**Interfaces:**
- Consumes: `createClient()`, `latestCode()`, `public.profiles`.
- Produces: `signOut(): Promise<never>`; the signed-in layout that plan 2 adds screens to.

- [ ] **Step 1: Write the failing tests**

```ts
test('a new person sees this month and an empty wallet', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Your \w+ starts here$/)
  await expect(page.getByText('₹0')).toBeVisible()
})
test('two people never see each other’s account', async ({ browser }) => {
  // Two browser contexts, each signed in: each page shows its own email and not the other's.
})
test('signing out locks the app', async ({ page }) => {
  await page.getByRole('button', { name: 'Sign out' }).click()
  await page.goto('/')
  await expect(page).toHaveURL('/login')
})
test('opening sign-in while signed in goes home', async ({ page }) => {
  await page.goto('/login')
  await expect(page).toHaveURL('/')
})
```

`accessibility.spec.ts` runs axe with the `wcag2a` and `wcag2aa` tags on both login steps and home, in light and dark mode, and expects no violations.

- [ ] **Step 2: Run them** with `npm run test:e2e -- home accessibility`. Expected: FAIL.
- [ ] **Step 3: Implement.** The month name uses the profile's `time_zone`. Show the empty wallet from the "New person" screen, with the line "Adding spending arrives in the next version." where the two buttons will go. Show the signed-in email and a "Sign out" button at the foot. `loading.tsx` copies the outline from the "First load" screen: invisible for the first 200ms using a CSS animation delay, and with no shimmer.
- [ ] **Step 4: Run them again.** Expected: PASS.
- [ ] **Step 5: Commit** as `feat: add empty home and sign out`.

### Task 6: Put it on a private web link

**Files:**
- Create: `README.md`
- Modify: `app/layout.tsx`
- Test: `tests/e2e/shell.spec.ts`

**Interfaces:**
- Consumes: everything above.
- Produces: a web link Sir Pol can open on a phone.

- [ ] **Step 1: Write the failing test** that `/login` has `<meta name="robots" content="noindex, nofollow">`.
- [ ] **Step 2: Run it** with `npm run test:e2e -- shell`. Expected: FAIL.
- [ ] **Step 3: Set `robots` in the root metadata** and run it again. Expected: PASS.
- [ ] **Step 4: Write the README:** how to run the app and its tests, and how to set up the online database and hosting.
- [ ] **Step 5: Connect the online Supabase project,** with the owner's go-ahead at the time: `supabase link`, `supabase db push`, then copy the email template, 600-second expiry and 60-second limit into its Auth settings.
- [ ] **Step 6: Connect hosting,** with the owner's go-ahead at the time: import the repository into Vercel and add the two environment variables.
- [ ] **Step 7: Check on a real phone.** The owner signs in with the email address of their own Supabase account and sees the empty home.
- [ ] **Step 8: Commit** as `docs: explain setup and deployment`.

## Known limit

Supabase's built-in email sends only to members of the project's own Supabase team, and only 2 messages an hour. That is enough for the owner to try plan 1. Other people need a proper email sender, which needs a web address, so it moves in with plan 6. Until then, the two-person privacy check runs in the automated tests.
