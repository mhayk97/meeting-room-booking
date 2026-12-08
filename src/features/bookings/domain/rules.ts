import {
  MAX_BOOKING_DURATION_MINUTES,
  MIN_BOOKING_DURATION_MINUTES,
  TITLE_MAX_LENGTH,
  WORKING_DAY_END_MINUTES,
  WORKING_DAY_START_MINUTES,
} from './constants'
import { isValidDate, parseTime, toDateKey, toLocalDateTime } from './time'
import type { Booking, BookingError, BookingInput, TimeRange } from './types'

export function isStartBeforeEnd(range: TimeRange): boolean {
  return range.start < range.end
}

/** Checks a single time point; both working-day boundaries are inclusive. */
export function isWithinWorkingHours(minutes: number): boolean {
  return minutes >= WORKING_DAY_START_MINUTES && minutes <= WORKING_DAY_END_MINUTES
}

export function checkDuration(range: TimeRange): 'TOO_SHORT' | 'TOO_LONG' | null {
  const duration = range.end - range.start
  if (duration < MIN_BOOKING_DURATION_MINUTES) return 'TOO_SHORT'
  if (duration > MAX_BOOKING_DURATION_MINUTES) return 'TOO_LONG'
  return null
}

/** Touching boundaries (10:00-11:00 and 11:00-12:00) do not overlap. */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.start < b.end && b.start < a.end
}

/** Parses a slot into a range; null if a time is invalid or start is not before end. */
export function toTimeRange(slot: Pick<Booking, 'start' | 'end'>): TimeRange | null {
  const start = parseTime(slot.start)
  const end = parseTime(slot.end)
  if (start === null || end === null) return null

  const range = { start, end }
  return isStartBeforeEnd(range) ? range : null
}

/**
 * Finds a booking on `date` that overlaps `range`.
 * `excludeId` skips the booking being edited so it never conflicts with itself.
 * Ranges where start is not before end never overlap anything.
 */
export function findOverlappingBooking(
  date: string,
  range: TimeRange,
  bookings: Booking[],
  excludeId?: string,
): Booking | undefined {
  if (!isStartBeforeEnd(range)) return undefined

  return bookings.find((booking) => {
    if (booking.id === excludeId || booking.date !== date) return false
    const bookingRange = toTimeRange(booking)
    return bookingRange !== null && rangesOverlap(range, bookingRange)
  })
}

/**
 * A moment is in the past once it is strictly before `now`, so a new booking may start exactly now.
 * Expects a valid date.
 */
export function isInPast(date: string, minutes: number, now: Date): boolean {
  return toLocalDateTime(date, minutes).getTime() < now.getTime()
}

/**
 * Bookings are read-only (no edit, no delete) from their exact start time onwards.
 * Invalid bookings are never modifiable.
 */
export function canModifyBooking(booking: Booking, now: Date): boolean {
  const start = parseTime(booking.start)
  if (start === null || !isValidDate(booking.date)) return false

  return toLocalDateTime(booking.date, start).getTime() > now.getTime()
}

/** Trims the title; an empty title becomes undefined. */
export function normalizeTitle(title: string | undefined): string | undefined {
  const trimmed = title?.trim()
  return trimmed ? trimmed : undefined
}

export function isTitleTooLong(title: string | undefined): boolean {
  return (normalizeTitle(title)?.length ?? 0) > TITLE_MAX_LENGTH
}

/**
 * Validates a booking against all business rules.
 * `bookings` are the existing bookings (any date); `excludeId` is the booking being edited.
 */
export function validateBookingInput(
  input: BookingInput,
  bookings: Booking[],
  now: Date,
  excludeId?: string,
): BookingError[] {
  const errors: BookingError[] = []

  if (isTitleTooLong(input.title)) errors.push({ code: 'TITLE_TOO_LONG', field: 'title' })

  const isDateValid = isValidDate(input.date)
  const start = parseTime(input.start)
  const end = parseTime(input.end)

  if (!isDateValid) errors.push({ code: 'INVALID_DATE', field: 'date' })
  if (start === null) errors.push({ code: 'INVALID_TIME', field: 'start' })
  if (end === null) errors.push({ code: 'INVALID_TIME', field: 'end' })
  if (!isDateValid || start === null || end === null) return errors

  const range: TimeRange = { start, end }

  if (!isWithinWorkingHours(start)) errors.push({ code: 'OUTSIDE_WORKING_HOURS', field: 'start' })
  if (!isWithinWorkingHours(end)) errors.push({ code: 'OUTSIDE_WORKING_HOURS', field: 'end' })

  if (!isStartBeforeEnd(range)) {
    errors.push({ code: 'START_NOT_BEFORE_END', field: 'end' })
  } else {
    const durationError = checkDuration(range)
    if (durationError) errors.push({ code: durationError, field: 'end' })
  }

  // YYYY-MM-DD keys compare correctly as strings
  if (input.date < toDateKey(now)) {
    errors.push({ code: 'PAST_DATE', field: 'date' })
  } else if (isInPast(input.date, start, now)) {
    errors.push({ code: 'PAST_TIME', field: 'start' })
  }

  if (findOverlappingBooking(input.date, range, bookings, excludeId)) {
    errors.push({ code: 'OVERLAP', field: 'start' })
  }

  return errors
}
