// A day is a plain 'YYYY-MM-DD' string, always read as UTC, so a device's own time zone can't shift it.

const HOME_ZONE = 'Asia/Kolkata'
const DAY_MS = 86_400_000

function formatIn(timeZone: string, now: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
  const format = (zone: string) => new Intl.DateTimeFormat(locale, { ...options, timeZone: zone }).format(now)
  try {
    return format(timeZone)
  } catch {
    return format(HOME_ZONE)
  }
}

/** The name of the month it is now for someone in this time zone. */
export function monthName(timeZone: string, now: Date): string {
  return formatIn(timeZone, now, 'en-IN', { month: 'long' })
}

/** The day it is now for someone in this time zone. */
export function dateIn(timeZone: string, now: Date): string {
  return formatIn(timeZone, now, 'en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

export function monthRange(day: string): { first: string; last: string } {
  const [year, month] = day.split('-').map(Number)
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)
  return { first: `${day.slice(0, 7)}-01`, last }
}

/** 24 December, with the year when it isn't this year. */
function dayAndMonth(day: string, today: string): string {
  const date = new Date(day)
  const month = formatIn('UTC', date, 'en-IN', { month: 'long' })
  const year = day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`
  return `${date.getUTCDate()} ${month}${year}`
}

function nearDay(day: string, today: string): string | null {
  const ago = (Date.parse(today) - Date.parse(day)) / DAY_MS
  return ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : null
}

export function dayHeading(day: string, today: string): string {
  const weekday = formatIn('UTC', new Date(day), 'en-IN', { weekday: 'long' })
  return nearDay(day, today) ?? `${weekday} ${dayAndMonth(day, today)}`
}

export function shortDay(day: string, today: string): string {
  return nearDay(day, today) ?? dayAndMonth(day, today)
}
