import { expect, test } from 'vitest'
import { parseSpend } from '@/lib/spends/input'

const spend = {
  id: 'aaaaaaaa-0000-4000-8000-000000000001',
  category_id: 'aaaaaaaa-0000-4000-8000-000000000002',
  amount_paise: 12000,
  note: ' Auto to the station ',
  spent_on: '2027-01-02',
  created_at: '2027-01-02T04:30:00.000Z',
}

test('a good spend passes, with its note trimmed and nothing extra', () => {
  expect(parseSpend({ ...spend, user_id: 'someone else' })).toEqual({ ...spend, note: 'Auto to the station' })
})

test.each([
  ['a bad id', { id: '1' }],
  ['a bad category', { category_id: null }],
  ['no amount', { amount_paise: 0 }],
  ['part of a paisa', { amount_paise: 1.5 }],
  ['too much', { amount_paise: 100000000 }],
  ['a long note', { note: 'x'.repeat(81) }],
  ['a note that is not text', { note: 5 }],
  ['a date that does not exist', { spent_on: '2027-02-30' }],
  ['a date before 2000', { spent_on: '1999-12-31' }],
  ['a bad time', { created_at: 'yesterday' }],
])('%s is refused', (_, change) => {
  expect(parseSpend({ ...spend, ...change })).toBeNull()
})

test('something that is not a spend is refused', () => {
  expect(parseSpend(null)).toBeNull()
  expect(parseSpend('spend')).toBeNull()
})
