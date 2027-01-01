import type { Spend } from './types'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const DAY = /^\d{4}-\d{2}-\d{2}$/
export const LONGEST_NOTE = 80
const MOST_PAISE = 99_999_999

const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value)

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY.test(value) || value < '2000-01-01') return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

/** Check a spend that came from the browser or the phone's storage. */
export function parseSpend(raw: unknown): Spend | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { id, category_id, amount_paise, note, spent_on, created_at } = raw as Record<string, unknown>
  if (!isUuid(id) || !isUuid(category_id) || !isDay(spent_on)) return null
  if (!Number.isInteger(amount_paise) || Number(amount_paise) < 1 || Number(amount_paise) > MOST_PAISE) return null
  if (typeof note !== 'string' || note.trim().length > LONGEST_NOTE) return null
  if (typeof created_at !== 'string' || Number.isNaN(Date.parse(created_at))) return null
  return { id, category_id, amount_paise: Number(amount_paise), note: note.trim(), spent_on, created_at }
}
