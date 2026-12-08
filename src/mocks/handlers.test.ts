import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { bookingsApi } from '@/features/bookings/api/bookingsApi'
import { findOverlappingBooking, toTimeRange } from '@/features/bookings/domain/rules'
import type { Booking } from '@/features/bookings/domain/types'
import { apiClient } from '@/shared/api/client'
import { ApiError } from '@/shared/api/httpClient'
import { armConflictSimulation } from './conflictSimulation'
import { db } from './db'

const TODAY = '2026-12-08'
const TOMORROW = '2026-12-09'
const DAY_AFTER = '2026-12-10'
const NOW = new Date(2026, 11, 8, 10, 7, 30)

const booking = (
  id: string,
  start: string,
  end: string,
  date = TOMORROW,
  title?: string,
): Booking => ({ id, date, start, end, ...(title ? { title } : {}) })

async function catchApiError<T>(promise: Promise<T>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) return error
    throw error
  }
  throw new Error('Expected the request to fail')
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('GET /bookings', () => {
  it('returns only bookings for the requested date, sorted by start', async () => {
    db.reset([
      booking('b', '14:00', '15:00'),
      booking('a', '09:00', '10:00'),
      booking('c', '09:00', '10:00', DAY_AFTER),
    ])

    const result = await bookingsApi.list(TOMORROW)

    expect(result.map((item) => item.id)).toEqual(['a', 'b'])
  })

  it.each([
    ['missing', {}],
    ['malformed', { date: '2026-12-8' }],
    ['non-existent', { date: '2026-02-30' }],
  ])('responds 400 for a %s date', async (_, query) => {
    const error = await catchApiError(apiClient.get('/bookings', { query }))
    expect(error).toMatchObject({ status: 400, code: 'BAD_REQUEST' })
  })
})

describe('POST /bookings', () => {
  it('creates a booking with a generated id and a trimmed title', async () => {
    const created = await bookingsApi.create({
      date: TOMORROW,
      start: '10:00',
      end: '11:00',
      title: '  Retro  ',
    })

    expect(created).toEqual({
      id: expect.any(String),
      date: TOMORROW,
      start: '10:00',
      end: '11:00',
      title: 'Retro',
    })
    await expect(bookingsApi.list(TOMORROW)).resolves.toEqual([created])
  })

  it('drops a whitespace-only title', async () => {
    const created = await bookingsApi.create({
      date: TOMORROW,
      start: '10:00',
      end: '11:00',
      title: '   ',
    })
    expect(created).not.toHaveProperty('title')
  })

  it.each([
    ['a missing field', { date: TOMORROW, start: '10:00' }],
    ['an unknown field', { id: 'x', date: TOMORROW, start: '10:00', end: '11:00' }],
    ['a malformed time', { date: TOMORROW, start: '9:00', end: '11:00' }],
    ['a non-existent date', { date: '2026-02-30', start: '10:00', end: '11:00' }],
    ['a non-string title', { date: TOMORROW, start: '10:00', end: '11:00', title: 42 }],
    ['an array body', []],
  ])('responds 400 for %s', async (_, body) => {
    const error = await catchApiError(apiClient.post('/bookings', body))
    expect(error).toMatchObject({ status: 400, code: 'BAD_REQUEST' })
  })

  it('responds 400 for a body that is not JSON', async () => {
    const response = await fetch(new URL('/api/bookings', window.location.origin), {
      method: 'POST',
      body: 'not json',
    })
    expect(response.status).toBe(400)
  })

  it.each([
    ['too short', { start: '10:00', end: '10:20' }, 'TOO_SHORT'],
    ['too long', { start: '10:00', end: '12:30' }, 'TOO_LONG'],
    ['outside working hours', { start: '17:30', end: '18:30' }, 'OUTSIDE_WORKING_HOURS'],
    ['in the past', { date: TODAY, start: '09:00', end: '10:00' }, 'PAST_TIME'],
    [
      'with a long title',
      { start: '10:00', end: '11:00', title: 'a'.repeat(101) },
      'TITLE_TOO_LONG',
    ],
  ])('responds 422 with details when the booking is %s', async (_, overrides, code) => {
    const error = await catchApiError(bookingsApi.create({ date: TOMORROW, ...overrides }))

    expect(error).toMatchObject({ status: 422, code: 'VALIDATION_ERROR' })
    expect(error.details.map((detail) => detail.code)).toContain(code)
  })

  it('responds 409 when the slot overlaps an existing booking', async () => {
    db.reset([booking('a', '10:00', '11:00')])

    const error = await catchApiError(
      bookingsApi.create({ date: TOMORROW, start: '10:30', end: '11:30' }),
    )

    expect(error).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      details: [{ code: 'OVERLAP', field: 'start' }],
    })
    await expect(bookingsApi.list(TOMORROW)).resolves.toHaveLength(1)
  })

  it('allows a booking that only touches existing ones', async () => {
    db.reset([booking('a', '10:00', '11:00'), booking('b', '12:00', '13:00')])

    await expect(
      bookingsApi.create({ date: TOMORROW, start: '11:00', end: '12:00' }),
    ).resolves.toMatchObject({ start: '11:00', end: '12:00' })
  })

  it('prefers 422 over 409 when an overlapping booking also breaks other rules', async () => {
    db.reset([booking('a', '10:00', '11:00')])

    const error = await catchApiError(
      bookingsApi.create({ date: TOMORROW, start: '10:30', end: '10:45' }),
    )

    expect(error.status).toBe(422)
    expect(error.details.map((detail) => detail.code)).toEqual(['TOO_SHORT', 'OVERLAP'])
  })
})

describe('PATCH /bookings/:id', () => {
  const existing = booking('a', '10:00', '11:00', TOMORROW, 'Planning')

  beforeEach(() => {
    db.reset([existing])
  })

  it('updates only the title and keeps the other fields', async () => {
    await expect(bookingsApi.update('a', { title: 'Retro' })).resolves.toEqual({
      ...existing,
      title: 'Retro',
    })
  })

  it('clears the title when an empty title is sent', async () => {
    const updated = await bookingsApi.update('a', { title: '  ' })
    expect(updated).not.toHaveProperty('title')
  })

  it('keeps the title when it is not part of the payload', async () => {
    const updated = await bookingsApi.update('a', { end: '11:30' })
    expect(updated).toEqual({ ...existing, end: '11:30' })
  })

  it('validates a partial time change against the stored start', async () => {
    const error = await catchApiError(bookingsApi.update('a', { end: '12:30' }))
    expect(error).toMatchObject({ status: 422, details: [{ code: 'TOO_LONG', field: 'end' }] })
  })

  it('rejects a start change that ends up after the stored end', async () => {
    const error = await catchApiError(bookingsApi.update('a', { start: '11:30' }))
    expect(error.details).toEqual([{ code: 'START_NOT_BEFORE_END', field: 'end' }])
  })

  it('does not conflict with itself when shifting inside its own slot', async () => {
    await expect(bookingsApi.update('a', { start: '10:30', end: '11:30' })).resolves.toMatchObject({
      start: '10:30',
      end: '11:30',
    })
  })

  it('still conflicts with other bookings on the same date', async () => {
    db.reset([existing, booking('b', '11:00', '12:00')])

    const error = await catchApiError(bookingsApi.update('a', { end: '11:30' }))

    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' })
    await expect(bookingsApi.list(TOMORROW)).resolves.toContainEqual(existing)
  })

  describe('changing the date', () => {
    it('moves the booking and keeps the times and title', async () => {
      const updated = await bookingsApi.update('a', { date: DAY_AFTER })

      expect(updated).toEqual({ ...existing, date: DAY_AFTER })
      await expect(bookingsApi.list(TOMORROW)).resolves.toEqual([])
      await expect(bookingsApi.list(DAY_AFTER)).resolves.toEqual([updated])
    })

    it('validates against bookings on the new date, not the original one', async () => {
      db.reset([existing, booking('b', '10:30', '11:30', DAY_AFTER)])

      const error = await catchApiError(bookingsApi.update('a', { date: DAY_AFTER }))

      expect(error).toMatchObject({ status: 409, code: 'CONFLICT' })
      await expect(bookingsApi.list(TOMORROW)).resolves.toEqual([existing])
    })

    it('allows the same times on a new date that is free at that time', async () => {
      db.reset([existing, booking('b', '11:00', '12:00', DAY_AFTER)])

      await expect(bookingsApi.update('a', { date: DAY_AFTER })).resolves.toMatchObject({
        date: DAY_AFTER,
      })
    })

    it('rejects moving to a past date', async () => {
      const error = await catchApiError(bookingsApi.update('a', { date: '2026-12-07' }))
      expect(error).toMatchObject({ status: 422, details: [{ code: 'PAST_DATE', field: 'date' }] })
    })

    it('rejects moving to an earlier time today', async () => {
      const error = await catchApiError(bookingsApi.update('a', { date: TODAY }))
      expect(error.details).toEqual([{ code: 'PAST_TIME', field: 'start' }])
    })
  })

  it('responds 404 for an unknown booking', async () => {
    const error = await catchApiError(bookingsApi.update('missing', { title: 'x' }))
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  it('parses the body before looking up the booking', async () => {
    const error = await catchApiError(apiClient.patch('/bookings/missing', { id: 'x' }))
    expect(error).toMatchObject({ status: 400, code: 'BAD_REQUEST' })
  })

  it('responds 403 when the booking has already started', async () => {
    db.reset([booking('started', '10:00', '11:00', TODAY)])

    const error = await catchApiError(bookingsApi.update('started', { title: 'x' }))

    expect(error).toMatchObject({ status: 403, code: 'BOOKING_LOCKED' })
  })

  it.each([
    ['an empty body', {}],
    ['an unknown field', { id: 'b' }],
    ['a malformed time', { end: '1130' }],
    ['a non-existent date', { date: '2026-04-31' }],
  ])('responds 400 for %s', async (_, body) => {
    const error = await catchApiError(apiClient.patch('/bookings/a', body))
    expect(error).toMatchObject({ status: 400, code: 'BAD_REQUEST' })
  })
})

describe('DELETE /bookings/:id', () => {
  it('removes a future booking', async () => {
    db.reset([booking('a', '10:30', '11:00', TODAY), booking('b', '12:00', '13:00', TODAY)])

    await expect(bookingsApi.remove('a')).resolves.toBeUndefined()
    await expect(bookingsApi.list(TODAY)).resolves.toEqual([booking('b', '12:00', '13:00', TODAY)])
  })

  it('responds 404 for an unknown booking', async () => {
    const error = await catchApiError(bookingsApi.remove('missing'))
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  it('responds 403 and keeps a booking that has already started', async () => {
    db.reset([booking('started', '10:00', '11:00', TODAY)])

    const error = await catchApiError(bookingsApi.remove('started'))

    expect(error).toMatchObject({ status: 403, code: 'BOOKING_LOCKED' })
    await expect(bookingsApi.list(TODAY)).resolves.toHaveLength(1)
  })
})

describe('conflict simulation', () => {
  it('makes the next valid create fail with a real 409 caused by another booking', async () => {
    armConflictSimulation()

    const error = await catchApiError(
      bookingsApi.create({ date: TOMORROW, start: '10:00', end: '11:00', title: 'Mine' }),
    )

    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' })
    await expect(bookingsApi.list(TOMORROW)).resolves.toEqual([
      expect.objectContaining({ start: '10:00', end: '11:00', title: 'Booked by someone else' }),
    ])
  })

  it('fires only once', async () => {
    armConflictSimulation()
    await catchApiError(bookingsApi.create({ date: TOMORROW, start: '10:00', end: '11:00' }))

    await expect(
      bookingsApi.create({ date: TOMORROW, start: '11:00', end: '12:00' }),
    ).resolves.toMatchObject({ start: '11:00' })
  })

  it('waits for a valid request and does not fire on invalid ones', async () => {
    armConflictSimulation()

    const invalid = await catchApiError(
      bookingsApi.create({ date: TOMORROW, start: '10:00', end: '10:10' }),
    )
    expect(invalid.status).toBe(422)

    const conflict = await catchApiError(
      bookingsApi.create({ date: TOMORROW, start: '10:00', end: '11:00' }),
    )
    expect(conflict.status).toBe(409)
  })

  it('also applies to updates and leaves the original booking unchanged', async () => {
    const original = booking('a', '10:00', '11:00')
    db.reset([original])
    armConflictSimulation()

    const error = await catchApiError(bookingsApi.update('a', { date: DAY_AFTER }))

    expect(error.status).toBe(409)
    await expect(bookingsApi.list(TOMORROW)).resolves.toEqual([original])
    await expect(bookingsApi.list(DAY_AFTER)).resolves.toEqual([
      expect.objectContaining({ title: 'Booked by someone else' }),
    ])
  })

  it('never creates a competing booking that overlaps the booking being edited', async () => {
    const original = booking('a', '10:00', '11:00')
    db.reset([original])
    armConflictSimulation()

    const error = await catchApiError(bookingsApi.update('a', { start: '10:30', end: '11:30' }))

    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' })
    await expect(bookingsApi.list(TOMORROW)).resolves.toEqual([
      original,
      expect.objectContaining({ start: '11:00', end: '11:30', title: 'Booked by someone else' }),
    ])
    expectNoStoredOverlaps()
  })

  it('takes the first valid free part when the requested slot spans existing bookings', async () => {
    db.reset([booking('a', '10:00', '10:30'), booking('b', '11:15', '12:00')])
    armConflictSimulation()

    const error = await catchApiError(bookingsApi.update('a', { start: '10:00', end: '11:00' }))

    expect(error.status).toBe(409)
    await expect(bookingsApi.list(TOMORROW)).resolves.toContainEqual(
      expect.objectContaining({ start: '10:30', end: '11:00', title: 'Booked by someone else' }),
    )
    expectNoStoredOverlaps()
  })

  it('does not fire when no valid competing booking fits, and stays armed', async () => {
    db.reset([booking('a', '10:00', '11:00')])
    armConflictSimulation()

    await expect(bookingsApi.update('a', { start: '10:15', end: '10:45' })).resolves.toMatchObject({
      start: '10:15',
      end: '10:45',
    })

    const error = await catchApiError(
      bookingsApi.create({ date: TOMORROW, start: '13:00', end: '14:00' }),
    )
    expect(error.status).toBe(409)
    expectNoStoredOverlaps()
  })
})

function expectNoStoredOverlaps() {
  const stored = db.all()
  stored.forEach((item) => {
    const range = toTimeRange(item)
    expect(range).not.toBeNull()
    if (range) expect(findOverlappingBooking(item.date, range, stored, item.id)).toBeUndefined()
  })
}
