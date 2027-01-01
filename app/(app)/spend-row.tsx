import { formatPaise } from '@/lib/money'
import type { Spend } from '@/lib/spends/types'
import styles from './spend-row.module.css'

/** One spend: a colour for its category, what it was for, a second line, and the amount. */
export function SpendRow({ spend, rank, detail }: { spend: Spend; rank: number | undefined; detail: string }) {
  return (
    <>
      <span aria-hidden="true" className={styles.swatch} data-rank={rank} />
      <span className={styles.text}>
        <b>{spend.note || 'Cash'}</b>
        <span>{detail}</span>
      </span>
      <span className={styles.amount}>{formatPaise(spend.amount_paise)}</span>
    </>
  )
}
