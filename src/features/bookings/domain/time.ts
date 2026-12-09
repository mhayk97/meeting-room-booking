const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const pad = (value: number) => String(value).padStart(2, '0')

export function parseTime(time: string): number | null {
  const match = TIME_PATTERN.exec(time)
  if (!match) return null

  const [, hours, minutes] = match
  return Number(hours) * 60 + Number(minutes)
}

export function formatTime(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/** Rejects dates that match the pattern but do not exist, such as February 31. */
export function isValidDate(date: string): boolean {
  const match = DATE_PATTERN.exec(date)
  if (!match) return false

  const [, year = 0, month = 0, day = 0] = match.map(Number)
  const parsed = new Date(year, month - 1, day)
  return (
    parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day
  )
}

/** Formats a Date as a local YYYY-MM-DD key (never via toISOString, which is UTC). */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(date: string, days: number): string {
  const shifted = toLocalDateTime(date, 0)
  shifted.setDate(shifted.getDate() + days)
  return toDateKey(shifted)
}

export function toLocalDateTime(date: string, minutes: number): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(year, month - 1, day, 0, minutes)
}
