'use server'

import { refresh } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { parseSpend } from './input'

// The database lets people touch only their own rows. These checks come first so that a bad
// request stops early.

type Result = { ok: boolean }

async function signedIn() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return data ? supabase : null
}

function result(action: string, error: { code: string } | null): Result {
  if (error) console.error(`${action} failed`, error.code)
  else refresh() // Sends the new data with the reply, so a change needs only one trip.
  return { ok: !error }
}

/** Save a new spend, or put back a deleted one. Saving the same one again changes nothing. */
export async function saveSpend(raw: unknown): Promise<Result> {
  const spend = parseSpend(raw)
  const supabase = await signedIn()
  if (!spend || !supabase) return { ok: false }
  const { error } = await supabase.from('spends').upsert(spend, { onConflict: 'id', ignoreDuplicates: true })
  return result('saveSpend', error)
}

export async function changeSpend(raw: unknown): Promise<Result> {
  const spend = parseSpend(raw)
  const supabase = await signedIn()
  if (!spend || !supabase) return { ok: false }
  const { category_id, amount_paise, note, spent_on } = spend
  const { data, error } = await supabase
    .from('spends').update({ category_id, amount_paise, note, spent_on }).eq('id', spend.id).select('id')
  // Nothing changed means it was deleted, perhaps on another device.
  return error || data.length === 1 ? result('changeSpend', error) : { ok: false }
}

export async function deleteSpend(id: string): Promise<Result> {
  const supabase = await signedIn()
  if (!supabase || typeof id !== 'string') return { ok: false }
  const { error } = await supabase.from('spends').delete().eq('id', id)
  return result('deleteSpend', error)
}

/** Bring what is on screen up to date without saving anything. */
export async function getFresh(): Promise<void> {
  refresh()
}
