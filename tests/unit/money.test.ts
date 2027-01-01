import { expect, test } from 'vitest'
import { formatPaise } from '@/lib/money'

test('shows paise as rupees with Indian commas', () => {
  expect(formatPaise(0)).toBe('₹0')
  expect(formatPaise(12000)).toBe('₹120')
  expect(formatPaise(12345600)).toBe('₹1,23,456')
  expect(formatPaise(9950)).toBe('₹99.50')
})
