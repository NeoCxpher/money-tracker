'use client'

import styles from './(app)/home.module.css'

export default function HomeError({ retry }: { retry: () => void }) {
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>That didn’t work</h1>
        <p>Nothing was changed. Check your connection and try again.</p>
      </header>
      <button className={styles.retry} onClick={retry}>Try again</button>
    </main>
  )
}
