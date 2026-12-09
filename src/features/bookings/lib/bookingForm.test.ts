import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/shared/api/httpClient'
import type { Booking } from '../domain/types'
import {
  bookingFormResolver,
  getInitialFormValues,
  toCreatePayload,
  toUpdatePayload,
  validateBookingForm,
  type BookingFormValues,
} from './bookingForm'
import { getMutationErrorMessage, getServerFieldErrors } from './errorMessages'

const NOW = new Date(2026, 11, 9, 11, 20)
const values = (overrides: Partial<BookingFormValues> = {}): BookingFormValues => ({
  date: '2026-12-10',
  start: '10:00',
  end: '11:00',
  title: '',
  ...overrides,
})

describe('getInitialFormValues', () => {
  it('uses the booking for edit', () => {
    const booking: Booking = { id: 'a', date: '2026-12-10', start: '10:00', end: '11:00' }

    expect(getInitialFormValues({ type: 'edit', booking }, null)).toEqual(values())
  })

  it('preselects the first slot at or after the preferred start for create', () => {
    const free = [
      { start: 540, end: 600 },
      { start: 783, end: 1080 },
    ]

    expect(getInitialFormValues({ type: 'create', date: '2026-12-10' }, free)).toEqual(
      values({ start: '09:00', end: '10:00' }),
    )
    expect(
      getInitialFormValues({ type: 'create', date: '2026-12-10', preferredStart: 783 }, free),
    ).toEqual(values({ start: '13:03', end: '14:03' }))
  })

  it('leaves times empty while availability is unknown or nothing is free', () => {
    const empty = values({ start: '', end: '' })

    expect(getInitialFormValues({ type: 'create', date: '2026-12-10' }, null)).toEqual(empty)
    expect(getInitialFormValues({ type: 'create', date: '2026-12-10' }, [])).toEqual(empty)
  })
})

describe('payloads', () => {
  it('trims the title and omits it on create when empty', () => {
    expect(toCreatePayload(values({ title: '  Sync  ' })).title).toBe('Sync')
    expect(toCreatePayload(values({ title: '   ' })).title).toBeUndefined()
  })

  it('sends an empty title on update so the server clears it', () => {
    expect(toUpdatePayload(values({ title: '   ' }))).toEqual({
      date: '2026-12-10',
      start: '10:00',
      end: '11:00',
      title: '',
    })
  })
})

describe('validateBookingForm', () => {
  const bookings: Booking[] = [{ id: 'x', date: '2026-12-10', start: '10:30', end: '11:30' }]

  it('passes valid values', () => {
    expect(validateBookingForm(values({ start: '09:00', end: '10:30' }), bookings, NOW)).toEqual({})
  })

  it('maps domain errors to field messages', () => {
    expect(validateBookingForm(values(), bookings, NOW)).toEqual({
      start: { type: 'OVERLAP', message: 'This time overlaps another booking.' },
    })
  })

  it('asks for missing times', () => {
    expect(validateBookingForm(values({ start: '', end: '' }), [], NOW)).toEqual({
      start: { type: 'INVALID_TIME', message: 'Enter a time, e.g. 09:30.' },
      end: { type: 'INVALID_TIME', message: 'Enter a time, e.g. 09:30.' },
    })
  })

  it('keeps only the first error per field', () => {
    const errors = validateBookingForm(values({ date: '2026-12-09', start: '08:00' }), [], NOW)

    expect(errors.start?.type).toBe('OUTSIDE_WORKING_HOURS')
  })

  it('does not conflict with the booking being edited', () => {
    expect(
      validateBookingForm(values({ start: '10:30', end: '11:30' }), bookings, NOW, 'x'),
    ).toEqual({})
  })
})

describe('bookingFormResolver', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('validates against the bookings of the date in the values', async () => {
    const byDate: Record<string, Booking[]> = {
      '2026-12-10': [{ id: 'x', date: '2026-12-10', start: '10:30', end: '11:30' }],
    }
    const getBookings = (date: string) => byDate[date]
    const resolve = (formValues: BookingFormValues) =>
      bookingFormResolver(
        formValues,
        { getBookings },
        { fields: {}, shouldUseNativeValidation: false },
      )

    expect((await resolve(values())).errors).toHaveProperty('start.type', 'OVERLAP')
    expect((await resolve(values({ date: '2026-12-11' }))).errors).toEqual({})
  })
})

describe('server errors', () => {
  it('maps 422 details to known fields and ignores unknown ones', () => {
    const error = new ApiError(422, {
      code: 'VALIDATION_ERROR',
      message: 'Invalid',
      details: [
        { field: 'end', code: 'TOO_LONG' },
        { field: 'room', code: 'TOO_LONG' },
        { field: 'start', code: 'SOMETHING_NEW' },
      ],
    })

    expect(getServerFieldErrors(error)).toEqual([
      { field: 'end', message: 'A booking can be at most 2h.' },
    ])
  })

  it('explains each failure in terms of the action', () => {
    const error = (status: number) => new ApiError(status, { code: 'X', message: 'Server says no' })

    expect(getMutationErrorMessage(error(409), 'save').title).toBe('This time was just booked')
    expect(getMutationErrorMessage(error(403), 'delete').message).toBe(
      "Bookings can't be deleted once they have started.",
    )
    expect(getMutationErrorMessage(error(404), 'save').title).toBe('This booking no longer exists')
    expect(getMutationErrorMessage(error(0), 'delete').title).toBe("Couldn't delete the booking")
  })

  it('only claims the schedule was refreshed after a 409 when it was', () => {
    const conflict = new ApiError(409, { code: 'CONFLICT', message: 'Taken' })

    expect(getMutationErrorMessage(conflict, 'save').message).toContain('has been refreshed')
    expect(
      getMutationErrorMessage(conflict, 'save', { isScheduleStale: true }).message,
    ).not.toContain('refreshed')
  })
})
