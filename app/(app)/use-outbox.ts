'use client'

import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import { deleteSpend, getFresh, saveSpend } from '@/lib/spends/actions'
import { cancel, keyFor, loadOutbox, storeOutbox, type Waiting } from '@/lib/spends/outbox'
import type { Spend } from '@/lib/spends/types'
import type { useFresh } from './use-fresh'

const QUIET_RETRIES_MS = [2_000, 8_000]

/** Keeps new spends on this phone until the server has them, and sends them one at a time. */
export function useOutbox(userId: string, track: ReturnType<typeof useFresh>) {
  const [waiting, setWaiting] = useState<Waiting[]>([])
  const [failed, setFailed] = useState(false)
  const items = useRef<Waiting[]>([])
  const stopped = useRef(false)
  const busy = useRef(false)
  const retries = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const stored = useRef(true)
  /** Spends that must not be sent yet. */
  const held = useRef(new Set<string>())

  /** What is waiting now. Another open tab may have changed it, so storage is read each time. */
  const read = useCallback(() => {
    if (stored.current) items.current = loadOutbox(userId)
    return items.current
  }, [userId])

  const change = useCallback((edit: (items: Waiting[]) => Waiting[]) => {
    items.current = edit(read())
    stored.current = storeOutbox(userId, items.current)
  }, [read, userId])

  /** Try every waiting spend once, including any added meanwhile. True when nothing is left. */
  const sendAll = useCallback(async () => {
    const tried = new Set<string>()
    const keyOf = ({ spend, cancelled }: Waiting) => `${spend.id} ${cancelled}`
    for (;;) {
      const item = read().find((candidate) => !tried.has(keyOf(candidate)) && !held.current.has(candidate.spend.id))
      if (!item || stopped.current) return items.current.length === 0
      tried.add(keyOf(item))
      const { spend, cancelled } = item
      change((now) => now.map((other) => (other.spend.id === spend.id ? { ...other, sent: true } : other)))
      const whenFresh = track()
      try {
        const { ok } = await (cancelled ? deleteSpend(spend.id) : saveSpend(spend))
        if (!ok) continue
      } catch {
        return false // No connection, so the rest would fail too.
      }
      // Undone while it was being saved: keep it, and this loop deletes it next.
      if (!cancelled && read().some((other) => other.spend.id === spend.id && other.cancelled)) continue
      change((now) => now.filter((other) => other.spend.id !== spend.id))
      if (stopped.current) return false
      // Not before, or the row would disappear between "waiting" and "saved".
      whenFresh(() => setWaiting((shown) => shown.filter((other) => other.spend.id !== spend.id)))
    }
  }, [change, read, track])

  const flush = useCallback(async () => {
    const run = async () => {
      clearTimeout(timer.current)
      if (busy.current || stopped.current || !navigator.onLine) return
      busy.current = true
      const before = read().length
      const done = await sendAll()
      busy.current = false
      if (stopped.current) return
      if (done) return setFailed(false)
      if (items.current.length < before) retries.current = 0 // Something got through.
      if (retries.current < QUIET_RETRIES_MS.length) {
        timer.current = setTimeout(run, QUIET_RETRIES_MS[retries.current++])
      } else {
        setFailed(items.current.some((item) => !item.cancelled))
      }
    }
    retries.current = 0
    await run()
  }, [read, sendAll])

  useEffect(() => {
    stopped.current = false
    busy.current = false
    stored.current = true
    read()
    startTransition(() => setWaiting(items.current))
    void flush()
    const reconnected = () => void flush()
    const changedElsewhere = ({ key }: StorageEvent) => {
      if (key !== keyFor(userId)) return
      const before = items.current
      const show = () => setWaiting(read())
      const gone = before.some((item) => !read().some((other) => other.spend.id === item.spend.id))
      if (!gone) return show()
      // The other tab saved it, so bring it in as saved before it stops waiting here.
      const whenFresh = track()
      getFresh().then(() => whenFresh(show), show)
    }
    window.addEventListener('online', reconnected)
    window.addEventListener('storage', changedElsewhere)
    return () => {
      stopped.current = true
      clearTimeout(timer.current)
      window.removeEventListener('online', reconnected)
      window.removeEventListener('storage', changedElsewhere)
    }
  }, [userId, flush, read, track])

  /** Keep a spend on this phone at once, and send it once `after` is done. */
  const add = useCallback((spend: Spend, after?: Promise<unknown>) => {
    const item = { spend, sent: false, cancelled: false }
    const append = (now: Waiting[]) => [...now.filter((other) => other.spend.id !== spend.id), item]
    change(append)
    setWaiting(append)
    if (!after) return void flush()
    held.current.add(spend.id)
    void after.then(() => {
      held.current.delete(spend.id)
      return flush()
    })
  }, [change, flush])

  /** Take back a spend that is still waiting. False when it has already been saved. */
  const takeBack = useCallback((id: string) => {
    if (!read().some((item) => item.spend.id === id)) return false
    change((now) => cancel(now, id))
    const mayBeSaved = items.current.some((item) => item.spend.id === id)
    setWaiting((shown) => shown.flatMap((item) => {
      if (item.spend.id !== id) return [item]
      return mayBeSaved ? [{ ...item, cancelled: true }] : []
    }))
    void flush()
    return true
  }, [change, flush, read])

  const retry = useCallback(() => {
    setFailed(false)
    void flush()
  }, [flush])

  return { waiting, failed, add, takeBack, retry }
}
