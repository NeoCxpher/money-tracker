import { expect, test } from 'vitest'
import { dateIn, dayHeading, monthName, monthRange, shortDay } from '@/lib/dates'

// 19:00 UTC on 31 January is already 1 February in India.
const lateJanuary = new Date('2027-01-31T19:00:00Z')

test('the month follows the person’s time zone', () => {
  expect(monthName('Asia/Kolkata', lateJanuary)).toBe('February')
  expect(monthName('UTC', lateJanuary)).toBe('January')
})

test('an unknown time zone falls back to Indian time', () => {
  expect(monthName('Not/AZone', lateJanuary)).toBe('February')
})

test('a spend just after midnight in India belongs to the new day', () => {
  const now = new Date('2026-12-31T19:00:00Z')
  expect(dateIn('Asia/Kolkata', now)).toBe('2027-01-01')
  expect(dateIn('UTC', now)).toBe('2026-12-31')
  expect(dateIn('Not/AZone', now)).toBe('2027-01-01')
})

test('a month runs from its first to its last day', () => {
  expect(monthRange('2027-01-15')).toEqual({ first: '2027-01-01', last: '2027-01-31' })
  expect(monthRange('2028-02-10')).toEqual({ first: '2028-02-01', last: '2028-02-29' })
})

test('days are named the way people say them', () => {
  expect(dayHeading('2027-01-01', '2027-01-01')).toBe('Today')
  expect(dayHeading('2026-12-31', '2027-01-01')).toBe('Yesterday')
  expect(dayHeading('2026-12-24', '2026-12-26')).toBe('Thursday 24 December')
  expect(dayHeading('2026-12-24', '2027-01-01')).toBe('Thursday 24 December 2026')
  expect(shortDay('2027-01-01', '2027-01-01')).toBe('Today')
  expect(shortDay('2026-12-24', '2026-12-26')).toBe('24 December')
  expect(shortDay('2026-12-24', '2027-01-01')).toBe('24 December 2026')
})
