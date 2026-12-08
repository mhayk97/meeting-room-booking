import { AppProviders } from './providers'
import styles from './App.module.css'

export function App() {
  return (
    <AppProviders>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>
      <div className={styles.shell}>
        <header className={styles.header}>
          <p className={styles.brand}>Meeting room</p>
        </header>
        <main id="main-content" tabIndex={-1} className={styles.main}>
          <h1>Meeting room booking</h1>
        </main>
      </div>
    </AppProviders>
  )
}
