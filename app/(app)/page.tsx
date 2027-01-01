import { redirect } from 'next/navigation'
import { monthName } from '@/lib/month'
import { createClient } from '@/lib/supabase/server'
import wallet from '../wallet.module.css'
import { signOut } from './actions'
import styles from './home.module.css'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: session } = await supabase.auth.getClaims()
  if (!session) redirect('/login')

  const { data: profile, error } = await supabase.from('profiles').select('time_zone').single()
  if (error) throw error

  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>Your {monthName(profile.time_zone, new Date())} starts here</h1>
        <p>Adding spending arrives in the next version.</p>
      </header>
      <div className={wallet.wallet}>
        <div className={styles.slot}>Your first payment goes here</div>
        <div className={wallet.pocket}><span>Spent so far</span><b>₹0</b></div>
      </div>
      <form action={signOut} className={styles.account}>
        <p>
          Signed in as <b>{session.claims.email}</b>
        </p>
        <button>Sign out</button>
      </form>
    </main>
  )
}
