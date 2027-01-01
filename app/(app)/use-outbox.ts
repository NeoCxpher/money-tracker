'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useCallback, useEffect, useRef, useState } from 'react'
import { deleteSpend, saveSpend } from '@/lib/spends/actions'
import { cancel, loadOutbox, storeOutbox, type Waiting } from '@/lib/spends/outbox'
import type { Spend } from '@/lib/spends/types'

const QUIET_RETRIES_MS = [2_000, 8_000]

/** Keeps new spends on this phone until the server has them, and sends them one at a time. */
export function useOutbox(userId: string) {
  const router = useRouter()
  const [waiting, setWaiting] = useState<Waiting[]>([])
  const [failed, setFailed] = useState(false)
  const items = useRef<Waiting[]>([])
  const stopped = useRef(false)
  const busy = useRef(false)
  const retries = useRef(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const change = useCallback((next: Waiting[]) => {
    items.current = next
    storeOutbox(userId, next)
  }, [userId])

  /** Try every waiting spend once, including any added meanwhile. True when nothing is left. */
  const sendAll = useCallback(async () => {
    const tried = new Set<string>()
    const keyOf = ({ spend, cancelled }: Waiting) => `${spend.id} ${cancelled}`
    for (;;) {
      const item = items.current.find((candidate) => !tried.has(keyOf(candidate)))
      if (!item || stopped.current) return items.current.length === 0
      tried.add(keyOf(item))
      const { spend, cancelled } = item
      change(items.current.map((other) => (other === item ? { ...item, sent: true } : other)))
      try {
        const { ok } = await (cancelled ? deleteSpend(spend.id) : saveSpend(spend))
        if (!ok) continue
      } catch {
        return false // No connection, so the rest would fail too.
      }
      // Undone while it was being saved: keep it, and this loop deletes it next.
      if (!cancelled && items.current.some((other) => other.spend.id === spend.id && other.cancelled)) continue
      change(items.current.filter((other) => other.spend.id !== spend.id))
      if (stopped.current) return false
      // Together, so the row never disappears between "waiting" and "saved".
      startTransition(() => {
        setWaiting((shown) => shown.filter((other) => other.spend.id !== spend.id))
        router.refresh()
      })
    }
  }, [change, router])

  const flush = useCallback(async () => {
    const run = async () => {
      clearTimeout(timer.current)
      if (busy.current || stopped.current || !navigator.onLine) return
      busy.current = true
      const before = items.current.length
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
  }, [sendAll])

  useEffect(() => {
    stopped.current = false
    busy.current = false
    items.current = loadOutbox(userId)
    startTransition(() => setWaiting(items.current))
    void flush()
    const reconnected = () => void flush()
    window.addEventListener('online', reconnected)
    return () => {
      stopped.current = true
      clearTimeout(timer.current)
      window.removeEventListener('online', reconnected)
    }
  }, [userId, flush])

  const add = useCallback((spend: Spend) => {
    const item = { spend, sent: false, cancelled: false }
    change([...items.current, item])
    setWaiting((shown) => [...shown, item])
    void flush()
  }, [change, flush])

  /** Take back a spend that is still waiting. False when it has already been saved. */
  const takeBack = useCallback((id: string) => {
    if (!items.current.some((item) => item.spend.id === id)) return false
    change(cancel(items.current, id))
    const mayBeSaved = items.current.some((item) => item.spend.id === id)
    setWaiting((shown) => shown.flatMap((item) => {
      if (item.spend.id !== id) return [item]
      return mayBeSaved ? [{ ...item, cancelled: true }] : []
    }))
    void flush()
    return true
  }, [change, flush])

  const retry = useCallback(() => {
    setFailed(false)
    void flush()
  }, [flush])

  return { waiting, failed, add, takeBack, retry }
}
