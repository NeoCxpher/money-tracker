const UNREACHABLE = 'We couldn’t reach sign-in. Check your connection and try again.'

const MESSAGES = new Map([
  ['otp_expired', 'That code is wrong or has expired. Check it, or send a new one.'],
  ['over_email_send_rate_limit', 'We just sent you a code. Wait a minute before asking for another.'],
  ['over_request_rate_limit', 'Too many tries. Wait a few minutes, then try again.'],
  ['email_address_invalid', 'Type your email address, like asha@example.com.'],
])

/** Turn a sign-in error code into words that say what to do next. */
export function authMessage(code: string | undefined): string {
  return MESSAGES.get(code ?? '') ?? UNREACHABLE
}
