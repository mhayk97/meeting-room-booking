import { useCallback, useState } from 'react'
import { isValidDate, toDateKey } from '@/features/bookings/domain/time'

const DATE_PARAM = 'date'

function readDateFromUrl(): string | null {
  const value = new URLSearchParams(window.location.search).get(DATE_PARAM)
  return value && isValidDate(value) ? value : null
}

/**
 * Selected day, kept in `?date=` so a link opens the same day. Falls back to today when the
 * parameter is missing or invalid. Uses replaceState so stepping through days does not
 * flood the browser history; other query parameters are preserved.
 */
export function useSelectedDate() {
  const [date, setDateState] = useState(() => readDateFromUrl() ?? toDateKey(new Date()))

  const setDate = useCallback((nextDate: string) => {
    const url = new URL(window.location.href)
    url.searchParams.set(DATE_PARAM, nextDate)
    window.history.replaceState(window.history.state, '', url)
    setDateState(nextDate)
  }, [])

  return [date, setDate] as const
}
