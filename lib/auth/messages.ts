const UNREACHABLE = 'We couldn’t reach sign-in. Check your connection and try again.'

const MESSAGES = new Map([
  ['otp_expired', 'That code is wrong or has expired. Check it, or send a new one.'],
  ['over_email_send_rate_limit', 'We just sent you a code. Wait a minute before asking for another.'],
  ['email_limit_reached', 'We can’t send more sign-in emails right now. Try again in an hour.'],
  ['over_request_rate_limit', 'Too many tries. Wait a few minutes, then try again.'],
  ['email_address_invalid', 'Type your email address, like asha@example.com.'],
])

/** Turn a sign-in error code into words that say what to do next. */
export function authMessage(code: string | undefined): string {
  return MESSAGES.get(code ?? '') ?? UNREACHABLE
}

/**
 * Supabase uses one error code for two limits: this person asked again too soon, so a code is
 * already in their inbox, or the whole project has run out of emails, so nothing was sent.
 */
export function codeWasJustSent(error: { code?: string; message: string }): boolean {
  return error.code === 'over_email_send_rate_limit' && error.message.includes('only request this after')
}
