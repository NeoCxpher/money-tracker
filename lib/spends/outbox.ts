import { parseSpend } from './input'
import type { Spend } from './types'

/** A spend that is on this phone but not yet known to be saved online. */
export type Waiting = {
  spend: Spend
  /** Tried at least once, so the server may have it even if no reply came back. */
  sent: boolean
  /** Undone by the person, and to be deleted in case it was saved. */
  cancelled: boolean
}

export const keyFor = (userId: string) => `outbox:${userId}`

export function loadOutbox(userId: string): Waiting[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(keyFor(userId)) ?? '[]')
    if (!Array.isArray(items)) return []
    return items.flatMap((item) => {
      const spend = parseSpend(item?.spend)
      return spend ? [{ spend, sent: item.sent === true, cancelled: item.cancelled === true }] : []
    })
  } catch {
    return []
  }
}

/** Returns false when the phone would not store it. */
export function storeOutbox(userId: string, items: Waiting[]): boolean {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify(items))
    return true
  } catch {
    return false
  }
}

export function cancel(items: Waiting[], id: string): Waiting[] {
  return items.flatMap((item) => {
    if (item.spend.id !== id) return [item]
    return item.sent ? [{ ...item, cancelled: true }] : []
  })
}

/** Edits and deletes that are shown before the server confirms them. Null means deleted. */
export type Changes = ReadonlyMap<string, Spend | null>

/** Saved, waiting and just changed spends as one list, newest first, each once. */
export function mergeSpends(saved: Spend[], waiting: Waiting[], changes: Changes = new Map()): Spend[] {
  const known = new Map(waiting.map((item) => [item.spend.id, item]))
  const savedIds = new Set(saved.map((spend) => spend.id))
  return [
    ...saved.filter((spend) => !known.get(spend.id)?.cancelled && !changes.has(spend.id)),
    ...[...changes.values()].filter((spend) => spend !== null),
    ...waiting.filter((item) => !item.cancelled && !savedIds.has(item.spend.id)).map((item) => item.spend),
  ].sort((a, b) =>
    b.spent_on.localeCompare(a.spent_on) || Date.parse(b.created_at) - Date.parse(a.created_at))
}

/** How much waiting spends change a month's saved total. `saved` must include the newest spends. */
export function waitingTotal(saved: Spend[], waiting: Waiting[], month: { first: string; last: string }): number {
  const savedIds = new Set(saved.map((spend) => spend.id))
  return waiting
    .filter(({ spend }) => spend.spent_on >= month.first && spend.spent_on <= month.last)
    .reduce((total, { spend, cancelled }) => {
      if (cancelled === savedIds.has(spend.id)) return total + (cancelled ? -spend.amount_paise : spend.amount_paise)
      return total
    }, 0)
}
