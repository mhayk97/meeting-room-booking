import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { armConflictSimulation } from '@/mocks/conflictSimulation'
import { db } from '@/mocks/db'
import { isApiError } from '@/shared/api/httpClient'
import { createQueryWrapper } from '@/test/queryWrapper'
import type { Booking } from '../domain/types'
import { bookingKeys } from './queryKeys'
import { useCreateBooking, useDeleteBooking, useUpdateBooking } from './useBookingMutations'
import { useBookings } from './useBookings'

const TODAY = '2026-12-08'
const TOMORROW = '2026-12-09'
const DAY_AFTER = '2026-12-10'
const NOW = new Date(2026, 11, 8, 10, 7, 30)

const booking = (id: string, start: string, end: string, date = TOMORROW): Booking => ({
  id,
  date,
  start,
  end,
})

/**
 * Mounts the lists for three dates (so they are active queries) together with the mutations.
 * Mutations resolve only after their refetches finish, so tests can read the cache right away.
 */
async function renderLoaded() {
  const { queryClient, wrapper } = createQueryWrapper()
  const { result } = renderHook(
    () => ({
      today: useBookings(TODAY),
      tomorrow: useBookings(TOMORROW),
      dayAfter: useBookings(DAY_AFTER),
      create: useCreateBooking(),
      update: useUpdateBooking(),
      remove: useDeleteBooking(),
    }),
    { wrapper },
  )

  await waitFor(() => {
    expect(result.current.today.isSuccess).toBe(true)
    expect(result.current.tomorrow.isSuccess).toBe(true)
    expect(result.current.dayAfter.isSuccess).toBe(true)
  })

  return {
    mutations: () => result.current,
    cached: (date: string) => queryClient.getQueryData<Booking[]>(bookingKeys.byDate(date)),
    fetchCount: (date: string) =>
      queryClient.getQueryState(bookingKeys.byDate(date))?.dataUpdateCount,
  }
}

async function run<T>(mutation: () => Promise<T>): Promise<Error | null> {
  let failure: Error | null = null
  await act(async () => {
    try {
      await mutation()
    } catch (error) {
      if (error instanceof Error) failure = error
    }
  })
  return failure
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useCreateBooking', () => {
  it('refreshes the bookings of the created date', async () => {
    const view = await renderLoaded()

    const error = await run(() =>
      view.mutations().create.mutateAsync({ date: TOMORROW, start: '10:00', end: '11:00' }),
    )

    expect(error).toBeNull()
    expect(view.cached(TOMORROW)).toEqual([expect.objectContaining({ start: '10:00' })])
    expect(view.fetchCount(DAY_AFTER)).toBe(1)
  })

  it('refreshes the date on 409 so the competing booking becomes visible', async () => {
    const view = await renderLoaded()
    armConflictSimulation()

    const error = await run(() =>
      view.mutations().create.mutateAsync({ date: TOMORROW, start: '10:00', end: '11:00' }),
    )

    expect(isApiError(error, 409)).toBe(true)
    expect(view.cached(TOMORROW)).toEqual([
      expect.objectContaining({ title: 'Booked by someone else' }),
    ])
  })

  it('does not refetch on validation errors', async () => {
    const view = await renderLoaded()

    const error = await run(() =>
      view.mutations().create.mutateAsync({ date: TOMORROW, start: '10:00', end: '10:10' }),
    )

    expect(isApiError(error, 422)).toBe(true)
    expect(view.fetchCount(TOMORROW)).toBe(1)
  })
})

describe('useUpdateBooking', () => {
  const original = booking('a', '10:00', '11:00')

  beforeEach(() => {
    db.reset([original])
  })

  it('refreshes only its own date when the date does not change', async () => {
    const view = await renderLoaded()

    await run(() =>
      view.mutations().update.mutateAsync({ booking: original, changes: { end: '11:30' } }),
    )

    expect(view.cached(TOMORROW)).toEqual([{ ...original, end: '11:30' }])
    expect(view.fetchCount(DAY_AFTER)).toBe(1)
  })

  it('refreshes both the original and the new date when the date changes', async () => {
    const view = await renderLoaded()

    await run(() =>
      view.mutations().update.mutateAsync({ booking: original, changes: { date: DAY_AFTER } }),
    )

    expect(view.cached(TOMORROW)).toEqual([])
    expect(view.cached(DAY_AFTER)).toEqual([{ ...original, date: DAY_AFTER }])
  })

  it('on 409 refreshes the target date only', async () => {
    const view = await renderLoaded()
    armConflictSimulation()

    const error = await run(() =>
      view.mutations().update.mutateAsync({ booking: original, changes: { date: DAY_AFTER } }),
    )

    expect(isApiError(error, 409)).toBe(true)
    expect(view.cached(DAY_AFTER)).toEqual([
      expect.objectContaining({ title: 'Booked by someone else' }),
    ])
    expect(view.fetchCount(TOMORROW)).toBe(1)
  })

  it('on 404 refreshes the original date', async () => {
    const view = await renderLoaded()
    db.remove('a')

    const error = await run(() =>
      view.mutations().update.mutateAsync({ booking: original, changes: { date: DAY_AFTER } }),
    )

    expect(isApiError(error, 404)).toBe(true)
    expect(view.cached(TOMORROW)).toEqual([])
    expect(view.fetchCount(DAY_AFTER)).toBe(1)
  })
})

describe('useDeleteBooking', () => {
  it('refreshes the date of the deleted booking', async () => {
    const target = booking('a', '10:00', '11:00')
    db.reset([target, booking('b', '12:00', '13:00')])
    const view = await renderLoaded()

    await run(() => view.mutations().remove.mutateAsync(target))

    expect(view.cached(TOMORROW)).toEqual([booking('b', '12:00', '13:00')])
  })

  it('on 403 refreshes the date so the booking shows its current state', async () => {
    const started = booking('a', '10:00', '11:00', TODAY)
    db.reset([started])
    const view = await renderLoaded()

    const error = await run(() => view.mutations().remove.mutateAsync(started))

    expect(isApiError(error, 403)).toBe(true)
    expect(view.fetchCount(TODAY)).toBe(2)
  })
})
