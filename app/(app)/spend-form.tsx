'use client'

import { useEffect, useRef, useState } from 'react'
import { dateIn } from '@/lib/dates'
import { pressKey } from '@/lib/keypad'
import { formatPaise } from '@/lib/money'
import { isDay, LONGEST_NOTE } from '@/lib/spends/input'
import type { Category, Spend } from '@/lib/spends/types'
import styles from './spend-form.module.css'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'del']

/** The full-screen form that adds a spend, or edits the one it is given. */
export function SpendForm({ spend, categories, timeZone, onSave, onClose }: {
  spend: Spend | null
  categories: Category[]
  timeZone: string
  onSave(spend: Spend): void
  onClose(): void
}) {
  const startingRupees = spend ? String(Math.floor(spend.amount_paise / 100)) : ''
  const [typed, setTyped] = useState(startingRupees)
  const [categoryId, setCategoryId] = useState(spend?.category_id ?? categories[0].id)
  const [note, setNote] = useState(spend?.note ?? '')
  const [day, setDay] = useState(spend?.spent_on ?? '')
  const [error, setError] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)

  // The keypad takes whole rupees. Keep any paise a spend came with unless its amount is retyped.
  const paise = spend && typed === startingRupees ? spend.amount_paise : Number(typed) * 100
  const category = categories.find(({ id }) => id === categoryId)
  const title = spend ? 'Edit spending' : 'Add spending'

  useEffect(() => heading.current?.focus(), [])

  function press(key: string) {
    setTyped((before) => pressKey(before, key))
    setError(null)
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') return onClose()
      const target = event.target as HTMLElement
      if (event.ctrlKey || event.metaKey || event.altKey || target.closest('input')) return
      if (/^\d$/.test(event.key)) press(event.key)
      else if (event.key === 'Backspace') press('del')
      else if (event.key === 'Enter' && !target.closest('button')) form.current?.requestSubmit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!paise) return setError('Type an amount first.')
    const today = dateIn(timeZone, new Date())
    if (spend && (!isDay(day) || day > today)) return setError('Choose today or an earlier date.')
    onSave({
      id: spend?.id ?? crypto.randomUUID(),
      category_id: categoryId,
      amount_paise: paise,
      note: note.trim(),
      spent_on: spend ? day : today,
      created_at: spend?.created_at ?? new Date().toISOString(),
    })
  }

  const ready = spend ? 'Save changes' : `Add ${formatPaise(paise)} to ${category?.name}`

  return (
    <div className={styles.screen} role="dialog" aria-modal="true" aria-labelledby="spend-title">
      <form ref={form} className={styles.form} onSubmit={submit} noValidate>
        <header className={styles.top}>
          <h1 id="spend-title" ref={heading} tabIndex={-1}>{title}</h1>
          <button type="button" onClick={onClose}>Cancel</button>
        </header>
        <output className={styles.amount} data-long={typed.length > 4 || undefined} aria-live="polite">
          {formatPaise(paise)}
        </output>
        <div className={styles.categories} role="group" aria-label="Category">
          {categories.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={id === categoryId} onClick={() => setCategoryId(id)}>
              {name}
            </button>
          ))}
        </div>
        <div className={styles.field}>
          <label htmlFor="note">What was it for? (optional)</label>
          <input
            id="note"
            value={note}
            maxLength={LONGEST_NOTE}
            placeholder="Auto to the station"
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        {spend && (
          <div className={styles.field}>
            <label htmlFor="day">Date</label>
            <input
              id="day"
              type="date"
              value={day}
              min="2000-01-01"
              max={dateIn(timeZone, new Date())}
              onChange={(event) => {
                setDay(event.target.value)
                setError(null)
              }}
            />
          </div>
        )}
        <div className={styles.keys} role="group" aria-label="Amount">
          {KEYS.map((key) => (
            <button key={key} type="button" aria-label={key === 'del' ? 'Delete last digit' : key} onClick={() => press(key)}>
              {key === 'del' ? (
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5" />
                </svg>
              ) : key}
            </button>
          ))}
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className={styles.save}>{paise ? ready : 'Enter an amount'}</button>
      </form>
    </div>
  )
}
