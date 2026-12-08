import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { resetConflictSimulation } from '@/mocks/conflictSimulation'
import { db } from '@/mocks/db'
import { server } from '@/mocks/node'

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' })
})

afterEach(() => {
  cleanup()
  server.resetHandlers()
  db.reset()
  resetConflictSimulation()
})

afterAll(() => {
  server.close()
})
