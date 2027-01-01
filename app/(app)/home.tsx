'use client'

import Link from 'next/link'
import { monthRange, shortDay } from '@/lib/dates'
import { formatPaise } from '@/lib/money'
import { rankCategories } from '@/lib/ranks'
import { mergeSpends, waitingTotal } from '@/lib/spends/outbox'
import type { CategoryTotal, Spend } from '@/lib/spends/types'
import wallet from '../wallet.module.css'
import styles from './home.module.css'
import { useShell } from './shell'
import { SpendRow } from './spend-row'

const LATEST = 4

/** The month so far. `saved` holds more than is shown, so spends still waiting aren't counted twice. */
export function Home({ month, today, saved, totals }: {
  month: string
  today: string
  saved: Spend[]
  totals: CategoryTotal[]
}) {
  const { categories, waiting, changes, openAdd, stayIfOffline } = useShell()
  const spends = mergeSpends(saved, waiting, changes)
  const total = totals.reduce((sum, { paise }) => sum + paise, 0) + waitingTotal(saved, waiting, monthRange(today))

  if (spends.length === 0) {
    return (
      <>
        <header className={styles.intro}>
          <h1>Your {month} starts here</h1>
          <p>Add the first one by hand.</p>
        </header>
        <div className={wallet.wallet}>
          <div className={styles.slot}>Your first payment goes here</div>
          <Pocket total={total} />
        </div>
        <button className={styles.main} onClick={openAdd}>Add spending by hand</button>
      </>
    )
  }

  const ranks = rankCategories(totals, categories)
  const waitingIds = new Set(waiting.map((item) => item.spend.id))
  const nameOf = new Map(categories.map(({ id, name }) => [id, name]))

  return (
    <>
      <header className={styles.intro}><h1>{month}</h1></header>
      <div className={wallet.wallet}><Pocket total={total} /></div>
      <section className={styles.latest}>
        <div className={styles.latestTop}>
          <h2>Latest</h2>
          <Link href="/history" onNavigate={(event) => stayIfOffline(event, 'History')}>See all</Link>
        </div>
        <ul>
          {spends.slice(0, LATEST).map((spend) => (
            <li key={spend.id}>
              <SpendRow
                spend={spend}
                rank={ranks.get(spend.category_id)}
                detail={`${shortDay(spend.spent_on, today)}, ${
                  waitingIds.has(spend.id) ? 'waiting to sync' : nameOf.get(spend.category_id)}`}
              />
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

function Pocket({ total }: { total: number }) {
  return <div className={wallet.pocket}><span>Spent so far</span><b data-testid="spent">{formatPaise(total)}</b></div>
}
