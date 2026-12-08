import { describe, expect, it } from 'vitest'
import { applyConflictSimulation, armConflictSimulationFromUrl } from './conflictSimulation'
import { db } from './db'

const NOW = new Date(2026, 11, 8, 10, 7, 30)
const input = { date: '2026-12-09', start: '10:00', end: '11:00' }

describe('armConflictSimulationFromUrl', () => {
  it('arms only for simulateConflict=true', () => {
    armConflictSimulationFromUrl('?simulateConflict=false&date=2026-12-09')
    applyConflictSimulation(input, NOW)
    expect(db.all()).toEqual([])

    armConflictSimulationFromUrl('?date=2026-12-09&simulateConflict=true')
    applyConflictSimulation(input, NOW)
    expect(db.all()).toEqual([expect.objectContaining(input)])
  })
})
