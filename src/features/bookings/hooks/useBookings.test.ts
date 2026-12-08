import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '@/mocks/db'
import { createQueryWrapper } from '@/test/queryWrapper'
import { bookingsApi } from '../api/bookingsApi'
import { useBookings } from './useBookings'

const DATE = '2026-12-09'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useBookings', () => {
  it('loads the bookings for the given date', async () => {
    db.reset([
      { id: 'a', date: DATE, start: '10:00', end: '11:00' },
      { id: 'b', date: '2026-12-10', start: '10:00', end: '11:00' },
    ])
    const { wrapper } = createQueryWrapper()

    const { result } = renderHook(() => useBookings(DATE), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.map((booking) => booking.id)).toEqual(['a'])
  })

  it('passes the abort signal to the API', async () => {
    const listSpy = vi.spyOn(bookingsApi, 'list')
    const { wrapper } = createQueryWrapper()

    const { result } = renderHook(() => useBookings(DATE), { wrapper })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(listSpy).toHaveBeenCalledWith(DATE, expect.any(AbortSignal))
  })

  it('aborts the request when the date changes before it finishes', async () => {
    const listSpy = vi.spyOn(bookingsApi, 'list')
    const { wrapper } = createQueryWrapper()

    const { rerender, result } = renderHook(({ date }) => useBookings(date), {
      wrapper,
      initialProps: { date: DATE },
    })
    rerender({ date: '2026-12-10' })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const firstSignal = listSpy.mock.calls[0]?.[1]
    expect(firstSignal?.aborted).toBe(true)
  })

  it('does not request an invalid date', () => {
    const listSpy = vi.spyOn(bookingsApi, 'list')
    const { wrapper } = createQueryWrapper()

    const { result } = renderHook(() => useBookings('2026-02-30'), { wrapper })

    expect(result.current.fetchStatus).toBe('idle')
    expect(listSpy).not.toHaveBeenCalled()
  })

  it('exposes API errors', async () => {
    vi.spyOn(bookingsApi, 'list').mockRejectedValue(new Error('boom'))
    const { wrapper } = createQueryWrapper()

    const { result } = renderHook(() => useBookings(DATE), { wrapper })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error?.message).toBe('boom')
  })
})
