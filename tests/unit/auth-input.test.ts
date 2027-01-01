import { expect, test } from 'vitest'
import { cleanCode, cleanEmail } from '@/lib/auth/input'

test('an email is trimmed and lower-cased', () => {
  expect(cleanEmail(' Asha@Example.com ')).toBe('asha@example.com')
})

test.each(['', 'asha@', '@example.com', 'asha@example', 'asha example@x.com', 'a@b@c.com'])(
  'rejects %j as an email',
  (raw) => expect(cleanEmail(raw)).toBeNull(),
)

test.each(['123456', '123 456', ' 123-456\n', '１２３４５６'])('reads %j as a code', (raw) => {
  expect(cleanCode(raw)).toBe('123456')
})

test.each(['', '12345', '1234567', '12345a'])('rejects %j as a code', (raw) => {
  expect(cleanCode(raw)).toBeNull()
})
