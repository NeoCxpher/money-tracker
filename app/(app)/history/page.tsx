import { dateIn } from '@/lib/dates'
import { findSpends, getPerson, monthTotals } from '@/lib/spends/read'
import { History } from './history'
import styles from './history.module.css'
import { PAGE, MOST_SHOWN } from './limits'

type Params = Record<'q' | 'category' | 'show', string | string[] | undefined>

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Params> }) {
  const [params, { timeZone, categories }] = await Promise.all([searchParams, getPerson()])
  const search = first(params.q).trim()
  const categoryId = categories.find(({ id }) => id === first(params.category))?.id ?? null
  const show = Math.min(Math.max(Math.trunc(Number(first(params.show))) || PAGE, PAGE), MOST_SHOWN)

  const today = dateIn(timeZone, new Date())
  const [{ spends, more }, totals] = await Promise.all([findSpends(search, categoryId, show), monthTotals(today)])

  return (
    <main className={styles.page}>
      <History
        today={today} saved={spends} more={more} totals={totals}
        search={search} categoryId={categoryId} show={show}
      />
    </main>
  )
}
