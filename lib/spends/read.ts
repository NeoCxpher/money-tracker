import { redirect } from 'next/navigation'
import { cache } from 'react'
import { monthRange } from '@/lib/dates'
import { createClient } from '@/lib/supabase/server'
import type { Category, CategoryTotal, Spend } from './types'

export type Person = { id: string; email: string; timeZone: string; categories: Category[] }

/** The signed-in person. Sends everyone else to sign in. */
export const getPerson = cache(async (): Promise<Person> => {
  const supabase = await createClient()
  const { data: session } = await supabase.auth.getClaims()
  if (!session) redirect('/login')

  const [profile, categories] = await Promise.all([
    supabase.from('profiles').select('time_zone').single(),
    supabase.from('categories').select('id, name').order('position'),
  ])
  if (profile.error) throw profile.error
  if (categories.error) throw categories.error

  return {
    id: session.claims.sub,
    email: session.claims.email ?? '',
    timeZone: profile.data.time_zone,
    categories: categories.data,
  }
})

/** Matching spends, newest first, in whole days: at least `atLeast` of them if there are that many. */
export async function findSpends(
  search: string, categoryId: string | null, atLeast: number,
): Promise<{ spends: Spend[]; more: boolean }> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('find_spends', {
    search, in_category: categoryId, at_least: atLeast,
  })
  if (error) throw error
  const rows = data as (Spend & { more: boolean })[]
  return {
    spends: rows.map(({ id, category_id, amount_paise, note, spent_on, created_at }) =>
      ({ id, category_id, amount_paise, note, spent_on, created_at })),
    more: rows[0]?.more ?? false,
  }
}

/** What each category adds up to in the month that `today` is in. */
export async function monthTotals(today: string): Promise<CategoryTotal[]> {
  const supabase = await createClient()
  const { first, last } = monthRange(today)
  const { data, error } = await supabase.rpc('spent_by_category', { first_day: first, last_day: last })
  if (error) throw error
  return data
}
