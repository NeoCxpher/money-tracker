import home from '../home.module.css'
import styles from './history.module.css'

export default function Loading() {
  return (
    <main className={`${styles.page} ${home.loading}`} aria-busy="true">
      <h1>History</h1>
      <p className={home.srOnly} role="status">Loading your spending</p>
      <div aria-hidden="true" className={styles.outline}>
        {['3.125rem', '6.125rem', '2rem', '2.5rem', '2.5rem', '2.5rem'].map((height, index) => (
          <span key={index} className={home.bone} style={{ height }} />
        ))}
      </div>
    </main>
  )
}
