'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { dayHeading } from '@/lib/dates'
import { formatPaise } from '@/lib/money'
import { rankCategories } from '@/lib/ranks'
import { mergeSpends } from '@/lib/spends/outbox'
import type { CategoryTotal, Spend } from '@/lib/spends/types'
import { useShell } from '../shell'
import { SpendRow } from '../spend-row'
import styles from './history.module.css'
import { MOST_SHOWN, PAGE } from './limits'

const TYPING_PAUSE_MS = 250

export function History({ today, saved, more, totals, search, categoryId, show }: {
  today: string
  saved: Spend[]
  more: boolean
  totals: CategoryTotal[]
  search: string
  categoryId: string | null
  show: number
}) {
  const { categories, waiting, changes, openAdd, openEdit, move, remove } = useShell()
  const router = useRouter()
  const [loading, startLoading] = useTransition()
  const [text, setText] = useState(search)
  const [chosen, setChosen] = useState(categoryId)
  const [openId, setOpenId] = useState<string | null>(null)
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined)

  // What this screen last asked for. Anything else in the address came from a link or the Back button.
  const [asked, setAsked] = useState({ search, categoryId })
  const [seen, setSeen] = useState({ search, categoryId })
  if (seen.search !== search || seen.categoryId !== categoryId) {
    setSeen({ search, categoryId })
    if (asked.search !== search || asked.categoryId !== categoryId) {
      setAsked({ search, categoryId })
      setText(search)
      setChosen(categoryId)
    }
  }

  useEffect(() => () => clearTimeout(typing.current), [])

  /** Ask the server, which searches everything and not only what is on screen. */
  function ask(next: { search: string; categoryId: string | null }, nextShow: number, wait = 0) {
    clearTimeout(typing.current)
    typing.current = setTimeout(() => {
      if (!navigator.onLine) return // The spends already here are still searched.
      const url = new URL(window.location.href)
      const set = (name: string, value: string) =>
        value ? url.searchParams.set(name, value) : url.searchParams.delete(name)
      set('q', next.search)
      set('category', next.categoryId ?? '')
      set('show', nextShow > PAGE ? String(nextShow) : '')
      setAsked(next)
      startLoading(() => router.replace(url.pathname + url.search, { scroll: false }))
    }, wait)
  }

  const nameOf = new Map(categories.map(({ id, name }) => [id, name]))
  const ranks = rankCategories(totals, categories)
  const waitingIds = new Set(waiting.map((item) => item.spend.id))
  const wanted = text.trim().toLowerCase()

  // Filtering here too makes typing feel instant, and covers spends the server doesn't have yet.
  const spends = mergeSpends(saved, waiting, changes).filter((spend) =>
    (!chosen || spend.category_id === chosen) &&
    (spend.note.toLowerCase().includes(wanted) || nameOf.get(spend.category_id)?.toLowerCase().includes(wanted)))
  const days = Map.groupBy(spends, (spend) => spend.spent_on)

  // Keep the keyboard's place when the row it was in closes or goes away.
  const list = useRef<HTMLDivElement>(null)
  const focusNext = useRef<string | null>(null)
  useEffect(() => {
    if (!focusNext.current) return
    const row = list.current?.querySelector<HTMLElement>(`[data-spend="${focusNext.current}"]`)
    focusNext.current = null
    row?.focus()
  })

  function removeSpend(spend: Spend) {
    const openable = spends.filter(({ id }) => id === spend.id || !waitingIds.has(id))
    const index = openable.indexOf(spend)
    focusNext.current = (openable[index + 1] ?? openable[index - 1])?.id ?? null
    setOpenId(null)
    remove(spend)
  }

  if (spends.length === 0 && !wanted && !chosen && !search && !categoryId) {
    return (
      <>
        <h1>History</h1>
        <p>Your spending will show here.</p>
        <button className={styles.main} onClick={openAdd}>Add spending by hand</button>
      </>
    )
  }

  return (
    <>
      <h1>History</h1>
      <input
        type="search"
        className={styles.search}
        aria-label="Search your spending"
        placeholder="Search a shop or note"
        autoComplete="off"
        enterKeyHint="search"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          ask({ search: event.target.value.trim(), categoryId: chosen }, PAGE, TYPING_PAUSE_MS)
        }}
      />
      <div className={styles.filters} role="group" aria-label="Category">
        {[{ id: null, name: 'All' }, ...categories].map(({ id, name }) => (
          <button
            key={name}
            aria-pressed={chosen === id}
            onClick={() => {
              setChosen(id)
              ask({ search: text.trim(), categoryId: id }, PAGE)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div ref={list} className={styles.days} aria-busy={loading}>
        {[...days].map(([day, items]) => (
          <section key={day} aria-labelledby={`day-${day}`}>
            <header>
              <h2 id={`day-${day}`}>{dayHeading(day, today)}</h2>
              <span data-testid="day-total">
                {formatPaise(items.reduce((sum, { amount_paise }) => sum + amount_paise, 0))}
              </span>
            </header>
            <ul>
              {items.map((spend) => {
                const category = nameOf.get(spend.category_id) ?? ''
                const rank = ranks.get(spend.category_id)
                if (waitingIds.has(spend.id)) {
                  return (
                    <li key={spend.id}>
                      <div className={styles.row}>
                        <SpendRow spend={spend} rank={rank} detail={`${category}, waiting to sync`} />
                      </div>
                    </li>
                  )
                }
                const isOpen = openId === spend.id
                return (
                  <li key={spend.id}>
                    <button
                      className={styles.row}
                      data-spend={spend.id}
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : spend.id)}
                    >
                      <SpendRow spend={spend} rank={rank} detail={category} />
                    </button>
                    {isOpen && (
                      <div className={styles.actions}>
                        <p>Move to</p>
                        {categories.filter(({ id }) => id !== spend.category_id).map((other) => (
                          <button
                            key={other.id}
                            className={styles.move}
                            onClick={() => {
                              focusNext.current = spend.id
                              setOpenId(null)
                              move(spend, other)
                            }}
                          >
                            {other.name}
                          </button>
                        ))}
                        <div className={styles.more}>
                          <button onClick={() => openEdit(spend)}>Edit</button>
                          <button className={styles.delete} onClick={() => removeSpend(spend)}>Delete</button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      {spends.length === 0 && !loading && <p role="status">Nothing matches. Try another shop name or choose All.</p>}
      {more && (show < MOST_SHOWN ? (
        <button
          className={styles.older}
          disabled={loading}
          onClick={() => ask({ search: text.trim(), categoryId: chosen }, Math.min(show + PAGE, MOST_SHOWN))}
        >
          Show older
        </button>
      ) : <p>Search to find older spending.</p>)}
    </>
  )
}
