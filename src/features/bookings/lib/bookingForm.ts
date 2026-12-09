import type { FieldError, Resolver } from 'react-hook-form'
import type { CreateBookingPayload, UpdateBookingPayload } from '../api/contract'
import { normalizeTitle, validateBookingInput } from '../domain/rules'
import { formatTime } from '../domain/time'
import type { Booking, BookingField, TimeRange } from '../domain/types'
import { BOOKING_ERROR_MESSAGES } from './errorMessages'
import { getDefaultSlot } from './timeOptions'

/** Raw input values; times are HH:mm or '' when nothing is selected. */
export type BookingFormValues = Record<BookingField, string>

export type BookingFormMode =
  { type: 'create'; date: string; preferredStart?: number } | { type: 'edit'; booking: Booking }

export type BookingFormContext = {
  /** Known bookings of a date, so values are always validated against their own date. */
  getBookings: (date: string) => Booking[] | undefined
  /** The booking being edited, so it never conflicts with itself. */
  excludeId?: string
}

export function getInitialFormValues(
  mode: BookingFormMode,
  freeIntervals: TimeRange[] | null,
): BookingFormValues {
  if (mode.type === 'edit') {
    const { date, start, end, title } = mode.booking
    return { date, start, end, title: title ?? '' }
  }

  const slot = freeIntervals && getDefaultSlot(freeIntervals, mode.preferredStart)
  return {
    date: mode.date,
    start: slot ? formatTime(slot.start) : '',
    end: slot ? formatTime(slot.end) : '',
    title: '',
  }
}

export function toCreatePayload(values: BookingFormValues): CreateBookingPayload {
  return {
    date: values.date,
    start: values.start,
    end: values.end,
    title: normalizeTitle(values.title),
  }
}

/** Sends every field; an empty title is sent as '' so the server clears it. */
export function toUpdatePayload(values: BookingFormValues): UpdateBookingPayload {
  return { date: values.date, start: values.start, end: values.end, title: values.title.trim() }
}

/** Domain validation mapped to one message per field (the first, most fundamental error wins). */
export function validateBookingForm(
  values: BookingFormValues,
  bookings: Booking[],
  now: Date,
  excludeId?: string,
): Partial<Record<BookingField, FieldError>> {
  const errors: Partial<Record<BookingField, FieldError>> = {}

  for (const error of validateBookingInput(toCreatePayload(values), bookings, now, excludeId)) {
    errors[error.field] ??= { type: error.code, message: BOOKING_ERROR_MESSAGES[error.code] }
  }

  return errors
}

/** Validates against the current time at the moment of validation, never a stale `now`. */
export const bookingFormResolver: Resolver<BookingFormValues, BookingFormContext> = (
  values,
  context,
) => {
  const errors = validateBookingForm(
    values,
    context?.getBookings(values.date) ?? [],
    new Date(),
    context?.excludeId,
  )
  return Object.keys(errors).length === 0 ? { values, errors: {} } : { values: {}, errors }
}
