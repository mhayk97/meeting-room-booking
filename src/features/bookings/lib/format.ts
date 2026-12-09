import { addDays, formatTime, toLocalDateTime } from '../domain/time'
import type { TimeRange } from '../domain/types'

const dayFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
})

/** "Wednesday, December 9" for a valid YYYY-MM-DD key. */
export function formatDayLabel(date: string): string {
  return dayFormatter.format(toLocalDateTime(date, 0))
}

export function getRelativeDayLabel(
  date: string,
  today: string,
): 'Today' | 'Tomorrow' | 'Yesterday' | null {
  if (date === today) return 'Today'
  if (date === addDays(today, 1)) return 'Tomorrow'
  if (date === addDays(today, -1)) return 'Yesterday'
  return null
}

/** "45m", "2h", "1h 30m". */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

export function formatTimeRange(range: TimeRange): string {
  return `${formatTime(range.start)}–${formatTime(range.end)}`
}
