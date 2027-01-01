import { expect, test } from 'vitest'
import { redirectFor } from '@/lib/auth/routes'

test.each([
  ['/', false, '/login'],
  ['/history', false, '/login'],
  ['/login-help', false, '/login'],
  ['/login', false, null],
  ['/login', true, '/'],
  ['/', true, null],
  ['/history', true, null],
])('%s when signedIn=%s goes to %s', (path, signedIn, to) => {
  expect(redirectFor(path, signedIn)).toBe(to)
})
