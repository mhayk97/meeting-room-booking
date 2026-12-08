import { setupWorker } from 'msw/browser'
import { armConflictSimulationFromUrl } from './conflictSimulation'
import { db } from './db'
import { handlers } from './handlers'
import { createSeedBookings } from './seed'

export async function startMockApi(): Promise<void> {
  db.reset(createSeedBookings(new Date()))
  armConflictSimulationFromUrl(window.location.search)

  await setupWorker(...handlers).start({
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
    onUnhandledFrame: 'bypass',
    quiet: import.meta.env.PROD,
  })
}
