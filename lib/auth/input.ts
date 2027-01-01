/** A tidy email address, or null if it can't be one. */
export function cleanEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase()
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}

/** Six digits, however they were typed or pasted, or null. */
export function cleanCode(raw: string): string | null {
  const code = raw.normalize('NFKC').replace(/[\s-]/g, '')
  return /^\d{6}$/.test(code) ? code : null
}
