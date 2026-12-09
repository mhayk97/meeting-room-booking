import { BookingsPage } from '@/pages/BookingsPage/BookingsPage'
import { AppProviders } from './providers'
import styles from './App.module.css'

export function App() {
  return (
    <AppProviders>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>
      <main id="main-content" tabIndex={-1} className={styles.main}>
        <BookingsPage />
      </main>
    </AppProviders>
  )
}
