import { expect, test } from 'vitest'
import { pressKey } from '@/lib/keypad'

test.each([
  ['', '5', '5'],
  ['', '0', ''],
  ['', '00', ''],
  ['12', '00', '1200'],
  ['99999', '00', '999990'],
  ['999999', '1', '999999'],
  ['12', 'del', '1'],
  ['', 'del', ''],
])('%s then %s gives %s', (typed, key, result) => {
  expect(pressKey(typed, key)).toBe(result)
})
