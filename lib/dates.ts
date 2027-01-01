const HOME_ZONE = 'Asia/Kolkata'

/** The name of the month it is now for someone in this time zone. */
export function monthName(timeZone: string, now: Date): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat('en-IN', { month: 'long', timeZone: zone }).format(now)
  try {
    return format(timeZone)
  } catch {
    return format(HOME_ZONE)
  }
}
