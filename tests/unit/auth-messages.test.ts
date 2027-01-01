import { expect, test } from 'vitest'
import { authMessage, codeWasJustSent } from '@/lib/auth/messages'

const wait = 'We just sent you a code. Wait a minute before asking for another.'

test('explains each failure and what to do next', () => {
  expect(authMessage('otp_expired')).toBe('That code is wrong or has expired. Check it, or send a new one.')
  expect(authMessage('over_email_send_rate_limit')).toBe(wait)
  expect(authMessage('over_request_rate_limit')).toBe('Too many tries. Wait a few minutes, then try again.')
  expect(authMessage('email_address_invalid')).toBe('Type your email address, like asha@example.com.')
  expect(authMessage(undefined)).toBe('We couldn’t reach sign-in. Check your connection and try again.')
  expect(authMessage('something_new')).toBe('We couldn’t reach sign-in. Check your connection and try again.')
})

test('tells a code sent moments ago apart from the limit on all emails', () => {
  const code = 'over_email_send_rate_limit'
  expect(codeWasJustSent({ code, message: 'For security purposes, you can only request this after 42 seconds.' })).toBe(true)
  expect(codeWasJustSent({ code, message: 'email rate limit exceeded' })).toBe(false)
  expect(codeWasJustSent({ code: 'otp_expired', message: 'Token has expired or is invalid' })).toBe(false)
  expect(authMessage('email_limit_reached')).toBe('We can’t send more sign-in emails right now. Try again in an hour.')
})
