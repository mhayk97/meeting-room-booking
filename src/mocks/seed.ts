import { addDays, toDateKey } from '@/features/bookings/domain/time'
import type { Booking } from '@/features/bookings/domain/types'

/** Demo data relative to `now`, so the app always opens with something to look at. */
export function createSeedBookings(now: Date): Booking[] {
  const today = toDateKey(now)
  const tomorrow = addDays(today, 1)

  return [
    { id: 'seed-1', date: today, start: '09:30', end: '10:00', title: 'Daily stand-up' },
    { id: 'seed-2', date: today, start: '13:00', end: '14:30', title: 'Design review' },
    { id: 'seed-3', date: today, start: '16:00', end: '17:00' },
    { id: 'seed-4', date: tomorrow, start: '11:00', end: '12:30', title: 'Sprint planning' },
  ]
}
