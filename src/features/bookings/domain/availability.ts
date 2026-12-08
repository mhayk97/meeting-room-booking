import {
  MIN_BOOKING_DURATION_MINUTES,
  WORKING_DAY_END_MINUTES,
  WORKING_DAY_START_MINUTES,
} from './constants'
import { toTimeRange } from './rules'
import { isValidDate, toDateKey } from './time'
import type { Booking, TimeRange } from './types'

/**
 * Earliest minute that can still be booked on `date`:
 * the start of the working day for future dates, the current minute (rounded up) for today,
 * and null for past or invalid dates.
 */
export function getEarliestBookableMinute(date: string, now: Date): number | null {
  if (!isValidDate(date)) return null

  // YYYY-MM-DD keys compare correctly as strings
  const today = toDateKey(now)
  if (date < today) return null
  if (date > today) return WORKING_DAY_START_MINUTES

  const hasPartialMinute = now.getSeconds() > 0 || now.getMilliseconds() > 0
  const nowMinutes = now.getHours() * 60 + now.getMinutes() + (hasPartialMinute ? 1 : 0)
  return Math.max(WORKING_DAY_START_MINUTES, nowMinutes)
}

/**
 * Free time ranges within the working day on `date`, sorted by start.
 * `excludeId` treats the booking being edited as free time.
 */
export function getFreeIntervals(
  date: string,
  bookings: Booking[],
  now: Date,
  excludeId?: string,
): TimeRange[] {
  const earliest = getEarliestBookableMinute(date, now)
  if (earliest === null) return []

  const busy = bookings
    .filter((booking) => booking.date === date && booking.id !== excludeId)
    .map(toTimeRange)
    .filter((range): range is TimeRange => range !== null)
    .sort((a, b) => a.start - b.start)

  const free: TimeRange[] = []
  let cursor = earliest

  for (const range of busy) {
    if (cursor < WORKING_DAY_END_MINUTES && range.start > cursor) {
      free.push({ start: cursor, end: Math.min(range.start, WORKING_DAY_END_MINUTES) })
    }
    cursor = Math.max(cursor, range.end)
  }

  if (cursor < WORKING_DAY_END_MINUTES) {
    free.push({ start: cursor, end: WORKING_DAY_END_MINUTES })
  }

  return free
}

/** True if at least one free interval fits the minimum booking duration. */
export function hasAvailableSlot(
  date: string,
  bookings: Booking[],
  now: Date,
  excludeId?: string,
): boolean {
  return getFreeIntervals(date, bookings, now, excludeId).some(
    (range) => range.end - range.start >= MIN_BOOKING_DURATION_MINUTES,
  )
}
