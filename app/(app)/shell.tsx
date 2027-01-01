'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore,
} from 'react'
import { dateIn } from '@/lib/dates'
import { formatPaise } from '@/lib/money'
import { changeSpend, deleteSpend, getFresh } from '@/lib/spends/actions'
import type { Changes, Waiting } from '@/lib/spends/outbox'
import type { Category, Spend } from '@/lib/spends/types'
import styles from './shell.module.css'
import { SpendForm } from './spend-form'
import { useFresh } from './use-fresh'
import { useOutbox } from './use-outbox'

const MESSAGE_MS = 8_000

type Message = { text: string; undo?: () => void }

type ShellValue = {
  categories: Category[]
  waiting: Waiting[]
  changes: Changes
  openAdd(): void
  openEdit(spend: Spend): void
  move(spend: Spend, category: Category): void
  remove(spend: Spend): void
  /** For a link's onNavigate. Without a connection, a page would open as the browser's own error page. */
  stayIfOffline(event: { preventDefault(): void }, name: string): void
}

const ShellContext = createContext<ShellValue | null>(null)

export function useShell(): ShellValue {
  const value = useContext(ShellContext)
  if (!value) throw new Error('useShell needs the signed-in layout')
  return value
}

function subscribeOnline(listener: () => void) {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

const TABS = [
  { href: '/', name: 'Home', icon: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z' },
  { href: '/history', name: 'History', icon: 'M5 6h14M5 12h14M5 18h9' },
]

const DOUBLE_TAP_MS = 350

const nameOf = (spend: Spend) => spend.note || 'Cash'

export function Shell({ userId, timeZone, categories, children }: {
  userId: string
  timeZone: string
  categories: Category[]
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const params = useSearchParams()
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true)
  const track = useFresh(categories)
  const { waiting, failed, add, takeBack, retry } = useOutbox(userId, track)
  const [message, setMessage] = useState<Message | null>(null)
  const [changes, setChanges] = useState<Changes>(new Map())
  const [editing, setEditing] = useState<Spend | null>(null)
  const queue = useRef<Promise<unknown>>(Promise.resolve())

  // The Add and Edit screens live in the address, so the phone's Back button closes them. Changing it
  // this way doesn't ask the server for anything, so they also open without a connection.
  const opener = useRef<Element | null>(null)
  const openedId = useRef('')
  const pushed = useRef(false)
  const closing = useRef(false)
  const closedAt = useRef(-Infinity)
  const edited = editing && params.get('edit') === editing.id ? editing : null
  const open = params.has('add') || edited !== null

  const openScreen = useCallback((name: string, value: string) => {
    opener.current = document.activeElement
    openedId.current = value
    pushed.current = true
    setMessage(null)
    const url = new URL(window.location.href)
    url.searchParams.set(name, value)
    window.history.pushState(null, '', url)
  }, [])

  const close = useCallback(() => {
    if (closing.current) return // Going back takes a moment, and a second press must not go back again.
    closing.current = true
    closedAt.current = performance.now()
    if (pushed.current) return window.history.back()
    const url = new URL(window.location.href)
    url.searchParams.delete('add')
    url.searchParams.delete('edit')
    window.history.replaceState(null, '', url)
  }, [])

  useEffect(() => {
    closing.current = false
    if (open) return
    pushed.current = false
    // An edited spend may have moved to another day, so look for its new place.
    const target = opener.current?.isConnected
      ? opener.current
      : openedId.current && document.querySelector(`[data-spend="${openedId.current}"]`)
    if (target instanceof HTMLElement) target.focus({ preventScroll: true })
    opener.current = null
    openedId.current = ''
  }, [open])

  /** Show a change at once, save it, and put things back if that fails. */
  const apply = useCallback((id: string, next: Spend | null, save: () => Promise<{ ok: boolean }>, problem: string) => {
    setChanges((shown) => new Map(shown).set(id, next))
    const settle = () => setChanges((shown) => {
      if (shown.get(id) !== next) return shown // A newer change has taken over.
      const rest = new Map(shown)
      rest.delete(id)
      return rest
    })
    // One after another, so that Undo can't overtake the change it undoes.
    queue.current = queue.current.then(async () => {
      const whenFresh = track()
      const { ok } = await save().catch(() => ({ ok: false }))
      if (ok) return whenFresh(settle)
      settle()
      setMessage({ text: `${problem} Check your connection and try again.` })
    })
  }, [track])

  const update = useCallback((before: Spend, after: Spend, text: string) => {
    const problem = `Couldn’t change ${nameOf(before)}.`
    apply(before.id, after, () => changeSpend(after), problem)
    setMessage({
      text,
      undo: () => apply(before.id, before, () => changeSpend(before), problem),
    })
  }, [apply])

  const value = useMemo<ShellValue>(() => ({
    categories,
    waiting,
    changes,
    openAdd: () => openScreen('add', ''),
    openEdit(spend) {
      setEditing(spend)
      openScreen('edit', spend.id)
    },
    move: (spend, category) => update(spend, { ...spend, category_id: category.id }, `Moved to ${category.name}`),
    remove(spend) {
      apply(spend.id, null, () => deleteSpend(spend.id), `Couldn’t delete ${nameOf(spend)}.`)
      setMessage({
        text: `${nameOf(spend)} deleted`,
        undo() {
          // Through the same safe list as new spends, so a lost connection can't lose it.
          setChanges((shown) => new Map([...shown].filter(([id]) => id !== spend.id)))
          add(spend, queue.current)
        },
      })
    },
    stayIfOffline(event, name) {
      if (navigator.onLine) return
      event.preventDefault()
      setMessage({ text: `${name} will open when you’re back online.` })
    },
  }), [add, apply, categories, changes, openScreen, update, waiting])

  function save(spend: Spend) {
    if (closing.current) return
    close()
    if (edited) {
      update(edited, spend, 'Changes saved')
      return
    }
    add(spend)
    const category = categories.find(({ id }) => id === spend.category_id)
    setMessage({
      text: `Added ${formatPaise(spend.amount_paise)} to ${category?.name}`,
      undo() {
        if (takeBack(spend.id)) return
        apply(spend.id, null, () => deleteSpend(spend.id), `Couldn’t take back ${nameOf(spend)}.`)
      },
    })
  }

  // Phones keep an app open for days, so catch up when it is opened again on a new day.
  const shownDay = useRef('')
  useEffect(() => {
    shownDay.current = dateIn(timeZone, new Date())
  }, [categories, timeZone])
  useEffect(() => {
    const reopened = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      if (dateIn(timeZone, new Date()) !== shownDay.current) getFresh().catch(() => {})
    }
    document.addEventListener('visibilitychange', reopened)
    window.addEventListener('online', reopened)
    return () => {
      document.removeEventListener('visibilitychange', reopened)
      window.removeEventListener('online', reopened)
    }
  }, [timeZone])

  const unsaved = waiting.filter((item) => !item.cancelled).map((item) => item.spend)

  return (
    <ShellContext value={value}>
      <div className={styles.shell} inert={open}>
        <div className={styles.content}>{children}</div>
        <div className={styles.foot}>
          <MessageBar message={message} onDone={() => setMessage(null)} />
          <div role="status">
            {!online ? (
              <p className={styles.bar}>
                <span><b>You’re offline</b> Keep adding. It will sync when you’re back.</span>
              </p>
            ) : failed && unsaved.length > 0 && (
              <div className={`${styles.bar} ${styles.failed}`}>
                <p>
                  <b>
                    {unsaved.length === 1
                      ? `${formatPaise(unsaved[0].amount_paise)} for ${nameOf(unsaved[0])} isn’t saved online`
                      : `${unsaved.length} spends aren’t saved online`}
                  </b>{' '}
                  {unsaved.length === 1 ? 'It’s' : 'They’re'} still safe on this phone.
                </p>
                <button onClick={retry}>Try again</button>
              </div>
            )}
          </div>
          <div
            className={styles.dock}
            onClickCapture={(event) => {
              // The second tap of a double tap on the button that was just here.
              if (performance.now() - closedAt.current > DOUBLE_TAP_MS) return
              event.preventDefault()
              event.stopPropagation()
            }}
          >
            <nav aria-label="Main">
              {TABS.map(({ href, name, icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={pathname === href ? 'page' : undefined}
                  onNavigate={(event) => value.stayIfOffline(event, name)}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d={icon} /></svg>
                  {name}
                </Link>
              ))}
            </nav>
            <button className={styles.add} aria-label="Add spending" onClick={value.openAdd}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </div>
        </div>
      </div>
      {open && (
        <SpendForm
          key={edited?.id ?? 'new'}
          spend={edited}
          categories={categories}
          timeZone={timeZone}
          onSave={save}
          onClose={close}
        />
      )}
    </ShellContext>
  )
}

/** A short message with Undo. It leaves by itself, but never while someone is reaching for it. */
function MessageBar({ message, onDone }: { message: Message | null; onDone(): void }) {
  const [held, setHeld] = useState(false)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    if (!message || held) return
    const timer = setTimeout(() => done.current(), MESSAGE_MS)
    return () => clearTimeout(timer)
  }, [message, held])

  return (
    <div
      className={styles.messageSpot}
      role="status"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {message && (
        <div className={styles.message}>
          <span>{message.text}</span>
          {message.undo && (
            <button
              onClick={() => {
                setHeld(false)
                onDone()
                message.undo?.()
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
