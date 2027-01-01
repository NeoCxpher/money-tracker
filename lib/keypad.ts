const MOST_DIGITS = 6

/** The rupees typed so far, after one more key: a digit, '00' or 'del'. */
export function pressKey(typed: string, key: string): string {
  if (key === 'del') return typed.slice(0, -1)
  return (typed + key).replace(/^0+/, '').slice(0, MOST_DIGITS)
}
