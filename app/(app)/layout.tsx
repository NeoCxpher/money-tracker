import { Suspense } from 'react'
import { getPerson } from '@/lib/spends/read'
import Loading from './loading'
import { Shell } from './shell'

async function SignedIn({ children }: { children: React.ReactNode }) {
  const { id, timeZone, categories } = await getPerson()
  // The key gives each person a fresh start on a shared phone.
  return <Shell key={id} userId={id} timeZone={timeZone} categories={categories}>{children}</Shell>
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<Loading />}><SignedIn>{children}</SignedIn></Suspense>
}
