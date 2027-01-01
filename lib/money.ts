/** Show whole paise as rupees, like ₹1,23,456 or ₹99.50. */
export function formatPaise(paise: number): string {
  const digits = paise % 100 ? 2 : 0
  const rupees = (paise / 100).toLocaleString('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  return `₹${rupees}`
}
