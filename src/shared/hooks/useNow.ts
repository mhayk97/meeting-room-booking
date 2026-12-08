import { useEffect, useState } from 'react'

const msUntilNextMinute = (date: Date) =>
  60_000 - (date.getSeconds() * 1000 + date.getMilliseconds())

/**
 * Current time, updated at the start of every minute and whenever the tab becomes visible again
 * (background tabs and sleeping laptops delay timers).
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>

    const scheduleNextTick = () => {
      timeoutId = setTimeout(() => {
        setNow(new Date())
        scheduleNextTick()
      }, msUntilNextMinute(new Date()))
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') setNow(new Date())
    }

    scheduleNextTick()
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      clearTimeout(timeoutId)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return now
}
