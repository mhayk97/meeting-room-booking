import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useNow } from './useNow'

const START = new Date(2026, 11, 8, 10, 7, 30)

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useNow', () => {
  it('returns the current time', () => {
    const { result } = renderHook(() => useNow())
    expect(result.current).toEqual(START)
  })

  it('updates exactly at the start of the next minute, then every minute', () => {
    const { result } = renderHook(() => useNow())

    act(() => vi.advanceTimersByTime(29_999))
    expect(result.current).toEqual(START)

    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toEqual(new Date(2026, 11, 8, 10, 8, 0))

    act(() => vi.advanceTimersByTime(60_000))
    expect(result.current).toEqual(new Date(2026, 11, 8, 10, 9, 0))
  })

  it('updates immediately when the tab becomes visible again', () => {
    const { result } = renderHook(() => useNow())
    vi.setSystemTime(new Date(2026, 11, 8, 11, 30, 15))

    act(() => setVisibility('hidden'))
    expect(result.current).toEqual(START)

    act(() => setVisibility('visible'))
    expect(result.current).toEqual(new Date(2026, 11, 8, 11, 30, 15))
  })

  it('cleans up its timer and listener on unmount', () => {
    const removeListener = vi.spyOn(document, 'removeEventListener')
    const { unmount } = renderHook(() => useNow())

    unmount()

    expect(vi.getTimerCount()).toBe(0)
    expect(removeListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })
})
