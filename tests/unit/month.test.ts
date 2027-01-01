import { expect, test } from 'vitest'
import { monthName } from '@/lib/month'

// 19:00 UTC on 31 January is already 1 February in India.
const lateJanuary = new Date('2027-01-31T19:00:00Z')

test('the month follows the person’s time zone', () => {
  expect(monthName('Asia/Kolkata', lateJanuary)).toBe('February')
  expect(monthName('UTC', lateJanuary)).toBe('January')
})

test('an unknown time zone falls back to Indian time', () => {
  expect(monthName('Not/AZone', lateJanuary)).toBe('February')
})
