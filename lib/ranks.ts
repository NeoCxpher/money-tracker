import type { Category, CategoryTotal } from './spends/types'

/** Where each category stands this month, 1 being the biggest. There are six shades, so 6 is the last rank. */
export function rankCategories(totals: CategoryTotal[], categories: Category[]): Map<string, number> {
  const spent = new Map(totals.map((total) => [total.category_id, total.paise]))
  const ordered = [...categories].sort((a, b) => (spent.get(b.id) ?? 0) - (spent.get(a.id) ?? 0))
  return new Map(ordered.map((category, index) => [category.id, Math.min(index + 1, 6)]))
}
