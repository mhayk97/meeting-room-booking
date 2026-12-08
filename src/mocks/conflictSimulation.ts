import { getFreeIntervals } from '@/features/bookings/domain/availability'
import { MIN_BOOKING_DURATION_MINUTES } from '@/features/bookings/domain/constants'
import { toTimeRange, validateBookingInput } from '@/features/bookings/domain/rules'
import { formatTime } from '@/features/bookings/domain/time'
import type { BookingInput } from '@/features/bookings/domain/types'
import { db } from './db'

/**
 * Simulates another user booking (part of) the same slot right before our request is processed.
 * Armed once (e.g. via `?simulateConflict=true`), it fires on the next otherwise valid
 * create/update, so the server's normal overlap validation produces a genuine 409.
 */
let armed = false

export function armConflictSimulation(): void {
  armed = true
}

export function armConflictSimulationFromUrl(search: string): void {
  if (new URLSearchParams(search).get('simulateConflict') === 'true') armConflictSimulation()
}

export function resetConflictSimulation(): void {
  armed = false
}

/**
 * The other user's booking: the first free part of the requested slot that is a valid booking
 * on its own, checked against all stored bookings (including the one being edited).
 */
function createCompetingBooking(input: BookingInput, now: Date): BookingInput | null {
  const requested = toTimeRange(input)
  if (!requested) return null

  const bookings = db.all()
  const candidates = getFreeIntervals(input.date, bookings, now)
    .map((free) => ({
      start: Math.max(free.start, requested.start),
      end: Math.min(free.end, requested.end),
    }))
    .filter((range) => range.end - range.start >= MIN_BOOKING_DURATION_MINUTES)
    .map((range) => ({
      date: input.date,
      start: formatTime(range.start),
      end: formatTime(range.end),
      title: 'Booked by someone else',
    }))

  return (
    candidates.find((candidate) => validateBookingInput(candidate, bookings, now).length === 0) ??
    null
  )
}

export function applyConflictSimulation(input: BookingInput, now: Date, excludeId?: string): void {
  if (!armed) return
  if (validateBookingInput(input, db.all(), now, excludeId).length > 0) return

  const competing = createCompetingBooking(input, now)
  if (!competing) return

  armed = false
  db.insert(competing)
}
