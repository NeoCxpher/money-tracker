'use client'

import { unstable_rethrow } from 'next/navigation'
import { useActionState, useEffect, useRef } from 'react'
import { authMessage } from '@/lib/auth/messages'
import { checkCode, sendCode, type LoginState } from './actions'
import styles from './login.module.css'

const START: LoginState = { step: 'email', email: '', error: null, notice: null }

async function next(prev: LoginState, form: FormData): Promise<LoginState> {
  const intent = form.get('intent')
  if (intent === 'back') return { ...START, email: prev.email }
  try {
    return await (intent === 'check' ? checkCode(prev, form) : sendCode(prev, form))
  } catch (error) {
    unstable_rethrow(error) // A successful sign-in redirects by throwing.
    return { ...prev, email: String(form.get('email') ?? prev.email), error: authMessage(undefined), notice: null }
  }
}

export function LoginForm() {
  const [state, action, pending] = useActionState(next, START)
  const field = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (state !== START) field.current?.focus()
  }, [state])

  const message = {
    'aria-invalid': state.error ? true : undefined,
    'aria-describedby': state.error ? 'login-error' : undefined,
  }

  return (
    <form action={action} className={styles.form} noValidate>
      {state.step === 'email' ? (
        <>
          <label htmlFor="email">Email address</label>
          <input
            key="email"
            ref={field}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            defaultValue={state.email}
            {...message}
          />
        </>
      ) : (
        <>
          <p>
            We sent a code to <b className={styles.address}>{state.email}</b>
          </p>
          <label htmlFor="code">Six-digit code</label>
          <input
            key="code"
            ref={field}
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            {...message}
          />
        </>
      )}
      {state.error && (
        <p id="login-error" role="alert" className={styles.error}>
          {state.error}
        </p>
      )}
      <p role="status" className={styles.notice}>{state.notice}</p>
      {state.step === 'email' ? (
        <>
          <button name="intent" value="send" className={styles.primary} disabled={pending}>
            Email me a code
          </button>
          <p className={styles.hint}>No password needed.</p>
        </>
      ) : (
        <>
          <button name="intent" value="check" className={styles.primary} disabled={pending}>
            Sign in
          </button>
          <div className={styles.others}>
            <button name="intent" value="send" disabled={pending}>Send a new code</button>
            <button name="intent" value="back" disabled={pending}>Use a different email</button>
          </div>
        </>
      )}
    </form>
  )
}
