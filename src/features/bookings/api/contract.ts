import type { BookingInput } from '../domain/types'

export const BOOKINGS_API_PATH = '/bookings'

export type CreateBookingPayload = BookingInput

/** Partial update; omitted fields keep their current values, an empty title clears it. */
export type UpdateBookingPayload = Partial<BookingInput>

export type BookingsApiErrorCode =
  'BAD_REQUEST' | 'VALIDATION_ERROR' | 'CONFLICT' | 'BOOKING_LOCKED' | 'NOT_FOUND'
