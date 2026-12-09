import { isApiError } from '@/shared/api/httpClient'
import {
  MAX_BOOKING_DURATION_MINUTES,
  MIN_BOOKING_DURATION_MINUTES,
  TITLE_MAX_LENGTH,
  WORKING_DAY_END_MINUTES,
  WORKING_DAY_START_MINUTES,
} from '../domain/constants'
import { formatTime } from '../domain/time'
import type { BookingErrorCode, BookingField } from '../domain/types'
import { formatDuration } from './format'

export const BOOKING_ERROR_MESSAGES: Record<BookingErrorCode, string> = {
  INVALID_DATE: 'Choose a valid date.',
  INVALID_TIME: 'Enter a time, e.g. 09:30.',
  START_NOT_BEFORE_END: 'End time must be after the start time.',
  OUTSIDE_WORKING_HOURS: `Bookings must be between ${formatTime(WORKING_DAY_START_MINUTES)} and ${formatTime(WORKING_DAY_END_MINUTES)}.`,
  TOO_SHORT: `A booking must be at least ${formatDuration(MIN_BOOKING_DURATION_MINUTES)}.`,
  TOO_LONG: `A booking can be at most ${formatDuration(MAX_BOOKING_DURATION_MINUTES)}.`,
  PAST_DATE: 'This date is in the past.',
  PAST_TIME: 'This time has already passed.',
  OVERLAP: 'This time overlaps another booking.',
  TITLE_TOO_LONG: `Title can be at most ${TITLE_MAX_LENGTH} characters.`,
}

const BOOKING_FIELDS: readonly string[] = ['date', 'start', 'end', 'title'] satisfies BookingField[]

const isBookingField = (field: string): field is BookingField => BOOKING_FIELDS.includes(field)

const isBookingErrorCode = (code: string): code is BookingErrorCode =>
  Object.hasOwn(BOOKING_ERROR_MESSAGES, code)

/** Field errors from a 422 response, so they can be shown next to the inputs. */
export function getServerFieldErrors(error: Error): { field: BookingField; message: string }[] {
  if (!isApiError(error, 422)) return []

  return error.details.flatMap((detail) =>
    isBookingField(detail.field) && isBookingErrorCode(detail.code)
      ? [{ field: detail.field, message: BOOKING_ERROR_MESSAGES[detail.code] }]
      : [],
  )
}

export type MutationErrorMessage = { title: string; message: string }

/**
 * User-facing explanation of a failed save or delete.
 * `isScheduleStale`: refreshing the schedule after the error failed, so it is not up to date.
 */
export function getMutationErrorMessage(
  error: Error,
  action: 'save' | 'delete',
  { isScheduleStale = false }: { isScheduleStale?: boolean } = {},
): MutationErrorMessage {
  if (isApiError(error, 409)) {
    return {
      title: 'This time was just booked',
      message: isScheduleStale
        ? "Someone else booked an overlapping time, and the latest schedule couldn't be loaded. Reload it to choose another time."
        : 'Someone else booked an overlapping time. The schedule has been refreshed, please choose another time.',
    }
  }
  if (isApiError(error, 403)) {
    return {
      title: 'This booking has already started',
      message: `Bookings can't be ${action === 'save' ? 'changed' : 'deleted'} once they have started.`,
    }
  }
  if (isApiError(error, 404)) {
    return {
      title: 'This booking no longer exists',
      message: 'It may have been deleted by someone else.',
    }
  }
  if (isApiError(error, 422)) {
    return { title: 'Please check the highlighted fields', message: error.message }
  }
  return {
    title: action === 'save' ? "Couldn't save the booking" : "Couldn't delete the booking",
    message: 'Check your connection and try again.',
  }
}
