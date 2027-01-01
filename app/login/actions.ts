'use server'

import { redirect } from 'next/navigation'
import { cleanCode, cleanEmail } from '@/lib/auth/input'
import { authMessage, codeWasJustSent } from '@/lib/auth/messages'
import { createClient } from '@/lib/supabase/server'

export type LoginState = {
  step: 'email' | 'code'
  email: string
  error: string | null
  notice: string | null
}

export async function sendCode(prev: LoginState, form: FormData): Promise<LoginState> {
  const raw = prev.step === 'code' ? prev.email : String(form.get('email') ?? '')
  const email = cleanEmail(raw)
  if (!email) {
    return { step: 'email', email: raw, error: authMessage('email_address_invalid'), notice: null }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({ email })
  if (error) {
    // Someone who reloaded while fetching their code still needs somewhere to type it.
    if (codeWasJustSent(error)) {
      return { step: 'code', email, error: authMessage(error.code), notice: null }
    }
    const code = error.code === 'over_email_send_rate_limit' ? 'email_limit_reached' : error.code
    return { step: prev.step, email, error: authMessage(code), notice: null }
  }

  const again = prev.step === 'code'
  return {
    step: 'code',
    email,
    error: null,
    notice: again ? 'We sent a new code. The old one no longer works.' : null,
  }
}

export async function checkCode(prev: LoginState, form: FormData): Promise<LoginState> {
  const token = cleanCode(String(form.get('code') ?? ''))
  if (!token) return { ...prev, error: 'Type the six digits from the email.', notice: null }

  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({ email: prev.email, token, type: 'email' })
  if (error) return { ...prev, error: authMessage(error.code), notice: null }

  redirect('/')
}
