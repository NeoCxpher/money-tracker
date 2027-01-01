import { expect, test } from 'vitest'
import { authMessage } from '@/lib/auth/messages'

const wait = 'We just sent you a code. Wait a minute before asking for another.'

test('explains each failure and what to do next', () => {
  expect(authMessage('otp_expired')).toBe('That code is wrong or has expired. Check it, or send a new one.')
  expect(authMessage('over_email_send_rate_limit')).toBe(wait)
  expect(authMessage('over_request_rate_limit')).toBe('Too many tries. Wait a few minutes, then try again.')
  expect(authMessage('email_address_invalid')).toBe('Type your email address, like asha@example.com.')
  expect(authMessage(undefined)).toBe('We couldn’t reach sign-in. Check your connection and try again.')
  expect(authMessage('something_new')).toBe('We couldn’t reach sign-in. Check your connection and try again.')
})
