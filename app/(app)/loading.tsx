import wallet from '../wallet.module.css'
import styles from './home.module.css'

export default function Loading() {
  return (
    <main className={`${styles.page} ${styles.loading}`} aria-busy="true">
      <p className={styles.srOnly} role="status">Loading your month</p>
      <div className={styles.intro} aria-hidden="true">
        <span className={styles.bone} style={{ width: '70%', height: '5.25rem' }} />
        <span className={styles.bone} style={{ width: '85%', height: '0.875rem' }} />
      </div>
      <div className={wallet.wallet} aria-hidden="true">
        <div className={`${styles.slot} ${styles.boneSlot}`} />
        <div className={wallet.pocket}><span>Spent so far</span></div>
      </div>
      <div className={styles.account} />
    </main>
  )
}
