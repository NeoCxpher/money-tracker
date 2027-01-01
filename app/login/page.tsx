import { LoginForm } from './login-form'
import wallet from '../wallet.module.css'
import styles from './login.module.css'

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <header className={styles.intro}>
        <h1>See where your money goes</h1>
        <p>Your bank&apos;s payment emails fill it in. You just tap a category.</p>
      </header>
      <div
        className={wallet.wallet}
        role="img"
        aria-label="Example month: Food ₹8,460, Groceries ₹6,240, Travel ₹3,180. Spent so far ₹17,880."
      >
        <div className={wallet.strip} data-rank="1"><span>Food</span><b>₹8,460</b></div>
        <div className={wallet.strip} data-rank="2"><span>Groceries</span><b>₹6,240</b></div>
        <div className={wallet.strip} data-rank="3"><span>Travel</span><b>₹3,180</b></div>
        <div className={wallet.pocket}><span>Spent so far</span><b>₹17,880</b></div>
      </div>
      <LoginForm />
    </main>
  )
}
