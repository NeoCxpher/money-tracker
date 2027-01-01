# Pocketwise

An expense tracker for India. It will fill itself in from bank payment emails and install from the browser on iPhone and Android.

So far you can sign in with a code sent to your email, add what you spend (with or without a connection), see the month so far, and search, move, edit or delete past spending. The plans are in `docs/superpowers/plans/`.

## Run it on your computer

You need Node 22 and [Docker](https://docs.docker.com/get-docker/), which runs a local copy of the database and sign-in.

```bash
npm ci
npx supabase start        # the first run downloads a few GB
./scripts/local-env.sh    # points the app at the local copy
npm run dev
```

Open http://127.0.0.1:3000. Sign-in emails don't leave your computer. Read them at http://127.0.0.1:54324.

## Check it

| Command | Checks |
|---|---|
| `npm run lint` and `npm run typecheck` | Code mistakes |
| `npm test` | Small pieces of logic |
| `npm run test:db` | Each person can reach only their own data |
| `npm run test:e2e` | The real app in a phone-sized browser |

The last two need `npx supabase start`. `npm run test:e2e` also needs `npx playwright install chromium` once, and port 3000 free. Every pull request runs all of them.

## Put it online

This has not been done yet.

1. **Email sender.** New free Supabase projects [can't change their sign-in emails](https://supabase.com/changelog/46599-changes-to-email-template-customisation-on-free-tier) until you connect your own email sender, and the default email has a link instead of a code. A free Gmail account works for a small group. Make a separate one for the app, turn on 2-Step Verification, and create an [app password](https://myaccount.google.com/apppasswords). Google stops a Gmail account at [500 emails a day](https://support.google.com/mail/answer/22839).
2. **Database.** Create a Supabase project, then run `npx supabase link` and `npx supabase db push`.
3. **Sign-in settings.** In the project's Auth settings, turn on custom SMTP (for Gmail: host `smtp.gmail.com`, port 587, the Gmail address as both sender and username, and the app password), use `supabase/templates/code.html` for both the "Confirm signup" and "Magic link" emails with the subject "Your Pocketwise code", set codes to six digits that expire after 600 seconds, and allow one email every 60 seconds.
4. **Hosting.** Import this repository into Vercel and add the two variables from `.env.example`, using the project's URL and publishable key.

Don't run `supabase config push`. The local settings have loose sign-in limits for the tests.
