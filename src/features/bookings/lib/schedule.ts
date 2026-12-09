import { getFreeIntervals } from '../domain/availability'
import {
  MIN_BOOKING_DURATION_MINUTES,
  WORKING_DAY_END_MINUTES,
  WORKING_DAY_START_MINUTES,
} from '../domain/constants'
import { canModifyBooking, toTimeRange } from '../domain/rules'
import { toLocalDateTime } from '../domain/time'
import type { Booking, TimeRange } from '../domain/types'

export type BookingStatus = 'upcoming' | 'in-progress' | 'ended'

export type ScheduleSegment =
  | { kind: 'booking'; range: TimeRange; booking: Booking; status: BookingStatus }
  /** `isBookable`: the gap is long enough for the minimum duration, at any minute. */
  | { kind: 'free'; range: TimeRange; isBookable: boolean }
  | { kind: 'past'; range: TimeRange }

export type DaySchedule = {
  segments: ScheduleSegment[]
  bookingCount: number
  /** Total length of the bookable free intervals. */
  availableMinutes: number
}

export const getDuration = (range: TimeRange) => range.end - range.start

function getBookingStatus(booking: Booking, end: number, now: Date): BookingStatus {
  if (canModifyBooking(booking, now)) return 'upcoming'
  return toLocalDateTime(booking.date, end).getTime() <= now.getTime() ? 'ended' : 'in-progress'
}

/**
 * Splits the working day into consecutive segments sorted by start:
 * bookings, free time, and time that has already passed (neither booked nor bookable).
 */
export function buildDaySchedule(date: string, bookings: Booking[], now: Date): DaySchedule {
  const bookingSegments = bookings
    .filter((booking) => booking.date === date)
    .flatMap((booking): ScheduleSegment[] => {
      const range = toTimeRange(booking)
      return range
        ? [{ kind: 'booking', range, booking, status: getBookingStatus(booking, range.end, now) }]
        : []
    })

  const freeSegments = getFreeIntervals(date, bookings, now).map((range) => ({
    kind: 'free' as const,
    range,
    isBookable: range.end - range.start >= MIN_BOOKING_DURATION_MINUTES,
  }))

  const segments: ScheduleSegment[] = []
  let cursor = WORKING_DAY_START_MINUTES

  for (const segment of [...bookingSegments, ...freeSegments].sort(
    (a, b) => a.range.start - b.range.start,
  )) {
    if (segment.range.start > cursor) {
      segments.push({ kind: 'past', range: { start: cursor, end: segment.range.start } })
    }
    segments.push(segment)
    cursor = Math.max(cursor, segment.range.end)
  }

  if (cursor < WORKING_DAY_END_MINUTES) {
    segments.push({ kind: 'past', range: { start: cursor, end: WORKING_DAY_END_MINUTES } })
  }

  const availableMinutes = freeSegments
    .filter((segment) => segment.isBookable)
    .reduce((total, segment) => total + getDuration(segment.range), 0)

  return { segments, bookingCount: bookingSegments.length, availableMinutes }
}
