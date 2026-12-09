import { hasAvailableSlot } from '../domain/availability'
import { MAX_BOOKING_DURATION_MINUTES, MIN_BOOKING_DURATION_MINUTES } from '../domain/constants'
import { formatTime, parseTime } from '../domain/time'
import type { Booking, TimeRange } from '../domain/types'

/** Suggestions are every 5 minutes. A booking can still start and end on any minute. */
export const TIME_STEP_MINUTES = 5
export const DEFAULT_BOOKING_DURATION_MINUTES = 60

export type TimeOption = { value: string; label: string }

/** Trims only. Shorthand such as "930" is not a time. */
export function normalizeTimeInput(text: string): string {
  return text.trim()
}

export function matchesTimeQuery(value: string, query: string): boolean {
  return value.startsWith(query)
}

const roundUpToStep = (minutes: number) =>
  Math.ceil(minutes / TIME_STEP_MINUTES) * TIME_STEP_MINUTES

const range = (from: number, to: number) => {
  const values: number[] = []
  for (let value = from; value <= to; value += TIME_STEP_MINUTES) values.push(value)
  return values
}

/** 5-minute starts that fit the minimum duration. A 10:03–10:33 gap has none. */
export function buildStartOptions(freeIntervals: TimeRange[]): number[] {
  return freeIntervals.flatMap((interval) =>
    range(roundUpToStep(interval.start), interval.end - MIN_BOOKING_DURATION_MINUTES),
  )
}

export function buildEndOptions(start: number, freeIntervals: TimeRange[]): number[] {
  const interval = freeIntervals.find((free) => free.start <= start && start < free.end)
  if (!interval) return []

  const latestEnd = Math.min(start + MAX_BOOKING_DURATION_MINUTES, interval.end)
  return range(start + MIN_BOOKING_DURATION_MINUTES, latestEnd)
}

const findIntervalForStart = (start: number, freeIntervals: TimeRange[]) =>
  freeIntervals.find(
    (free) => free.start <= start && start + MIN_BOOKING_DURATION_MINUTES <= free.end,
  )

export function isAvailableStart(start: number, freeIntervals: TimeRange[]): boolean {
  return findIntervalForStart(start, freeIntervals) !== undefined
}

export function isAvailableEnd(start: number, end: number, freeIntervals: TimeRange[]): boolean {
  const interval = findIntervalForStart(start, freeIntervals)
  return (
    interval !== undefined &&
    end >= start + MIN_BOOKING_DURATION_MINUTES &&
    end <= Math.min(start + MAX_BOOKING_DURATION_MINUTES, interval.end)
  )
}

export function hasBookableTime(date: string, bookings: Booking[], now: Date): boolean {
  return hasAvailableSlot(date, bookings, now)
}

/** One hour when it fits, otherwise the interval's exact end, not the next 5-minute mark. */
export function getDefaultEnd(start: number, freeIntervals: TimeRange[]): number | null {
  const interval = findIntervalForStart(start, freeIntervals)
  if (!interval) return null

  const latest = Math.min(start + MAX_BOOKING_DURATION_MINUTES, interval.end)
  const preferred = start + DEFAULT_BOOKING_DURATION_MINUTES
  return preferred <= latest ? preferred : latest
}

export function getDefaultSlot(freeIntervals: TimeRange[], preferredStart = 0): TimeRange | null {
  for (const interval of freeIntervals) {
    if (interval.end <= preferredStart) continue
    const start = Math.max(interval.start, preferredStart)
    const end = getDefaultEnd(start, [interval])
    if (end !== null) return { start, end }
  }
  return null
}

/** Leaves the end unchanged when the start is incomplete or cannot be booked. */
export function adjustEndForStart(start: string, end: string, freeIntervals: TimeRange[]): string {
  const startMinutes = parseTime(start)
  if (startMinutes === null || !isAvailableStart(startMinutes, freeIntervals)) return end

  const endMinutes = parseTime(end)
  if (endMinutes !== null && isAvailableEnd(startMinutes, endMinutes, freeIntervals)) {
    return end
  }

  const defaultEnd = getDefaultEnd(startMinutes, freeIntervals)
  return defaultEnd === null ? end : formatTime(defaultEnd)
}

/** Always lists the selected time, and marks it unavailable when it no longer fits. */
function toSelectOptions(
  available: number[],
  selected: string,
  isSelectedAvailable: boolean,
): TimeOption[] {
  const options = available.map((minutes) => {
    const time = formatTime(minutes)
    return { value: time, label: time }
  })

  const isListable = parseTime(selected) !== null
  if (isListable && !options.some((option) => option.value === selected)) {
    options.push({
      value: selected,
      label: isSelectedAvailable ? selected : `${selected} (unavailable)`,
    })
    options.sort((a, b) => a.value.localeCompare(b.value))
  }

  return options
}

/** Unknown availability lists only the current value, without marking it unavailable. */
export function buildTimeFieldOptions(
  freeIntervals: TimeRange[] | null,
  start: string,
  end: string,
): { startOptions: TimeOption[]; endOptions: TimeOption[] } {
  if (!freeIntervals) {
    return {
      startOptions: toSelectOptions([], start, true),
      endOptions: toSelectOptions([], end, true),
    }
  }

  const startMinutes = parseTime(start)
  const validStart =
    startMinutes !== null && isAvailableStart(startMinutes, freeIntervals) ? startMinutes : null
  const endMinutes = parseTime(end)
  const isEndAvailable =
    validStart !== null &&
    endMinutes !== null &&
    isAvailableEnd(validStart, endMinutes, freeIntervals)

  return {
    startOptions: toSelectOptions(buildStartOptions(freeIntervals), start, validStart !== null),
    endOptions: toSelectOptions(
      validStart === null ? [] : buildEndOptions(validStart, freeIntervals),
      end,
      isEndAvailable,
    ),
  }
}
