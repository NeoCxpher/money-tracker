import { expect, test } from 'vitest'
import { rankCategories } from '@/lib/ranks'

const categories = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id, name: id }))

test('the biggest category comes first', () => {
  const ranks = rankCategories([{ category_id: 'c', paise: 500 }, { category_id: 'b', paise: 900 }], categories)
  expect(ranks.get('b')).toBe(1)
  expect(ranks.get('c')).toBe(2)
})

test('ties and unused categories keep their usual order, and ranks stop at 6', () => {
  const ranks = rankCategories([{ category_id: 'd', paise: 5 }, { category_id: 'b', paise: 5 }], categories)
  expect([...ranks]).toEqual([['b', 1], ['d', 2], ['a', 3], ['c', 4], ['e', 5], ['f', 6], ['g', 6]])
})
