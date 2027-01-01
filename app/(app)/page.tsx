import { dateIn, monthName } from '@/lib/dates'
import { findSpends, getPerson, monthTotals } from '@/lib/spends/read'
import { signOut } from './actions'
import { Home } from './home'
import styles from './home.module.css'

// More than Home shows, so it can tell which spends on the phone are already saved.
const NEWEST = 50

export default async function HomePage() {
  const { email, timeZone } = await getPerson()
  const now = new Date()
  const today = dateIn(timeZone, now)
  const [{ spends }, totals] = await Promise.all([findSpends('', null, NEWEST), monthTotals(today)])

  return (
    <main className={styles.page}>
      <Home month={monthName(timeZone, now)} today={today} saved={spends} totals={totals} />
      <form action={signOut} className={styles.account}>
        <p>
          Signed in as <b>{email}</b>
        </p>
        <button>Sign out</button>
      </form>
    </main>
  )
}
