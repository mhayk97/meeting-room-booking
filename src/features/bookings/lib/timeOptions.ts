import { hasAvailableSlot } from '../domain/availability'
import { MAX_BOOKING_DURATION_MINUTES, MIN_BOOKING_DURATION_MINUTES } from '../domain/constants'
import { formatTime, parseTime } from '../domain/time'
import type { Booking, TimeRange } from '../domain/types'

/** UI granularity of the time pickers; the domain itself accepts any minute. */
export const TIME_STEP_MINUTES = 5
export const DEFAULT_BOOKING_DURATION_MINUTES = 60

export type TimeOption = { value: string; label: string }

/** Trims typed text. Only a full HH:mm is a time; anything else is left for validation to explain. */
export function normalizeTimeInput(text: string): string {
  return text.trim()
}

/** Whether a suggested HH:mm starts with the text being typed ("10:0" matches 10:05). */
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

/**
 * Step-aligned start times that leave room for the minimum duration inside a free interval.
 * A free gap of 10:03–10:33 yields nothing: the first aligned start, 10:05, cannot fit 30 minutes.
 */
export function buildStartOptions(freeIntervals: TimeRange[]): number[] {
  return freeIntervals.flatMap((interval) =>
    range(roundUpToStep(interval.start), interval.end - MIN_BOOKING_DURATION_MINUTES),
  )
}

/** End times for `start`: minimum to maximum duration, never past the end of its free interval. */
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

/** Any start a booking can have here, aligned to the step or not (e.g. an existing 10:03). */
export function isAvailableStart(start: number, freeIntervals: TimeRange[]): boolean {
  return findIntervalForStart(start, freeIntervals) !== undefined
}

/** Whether `start`–`end` fits a free interval with a valid duration, regardless of the step. */
export function isAvailableEnd(start: number, end: number, freeIntervals: TimeRange[]): boolean {
  const interval = findIntervalForStart(start, freeIntervals)
  return (
    interval !== undefined &&
    end >= start + MIN_BOOKING_DURATION_MINUTES &&
    end <= Math.min(start + MAX_BOOKING_DURATION_MINUTES, interval.end)
  )
}

/** True if the day still has a free interval long enough for the minimum duration. */
export function hasBookableTime(date: string, bookings: Booking[], now: Date): boolean {
  return hasAvailableSlot(date, bookings, now)
}

/**
 * One hour when it fits, otherwise the latest exact minute the interval allows.
 * This does not follow the suggestion step, so a 10:03–10:33 gap ends at 10:33.
 */
export function getDefaultEnd(start: number, freeIntervals: TimeRange[]): number | null {
  const interval = findIntervalForStart(start, freeIntervals)
  if (!interval) return null

  const latest = Math.min(start + MAX_BOOKING_DURATION_MINUTES, interval.end)
  const preferred = start + DEFAULT_BOOKING_DURATION_MINUTES
  return preferred <= latest ? preferred : latest
}

/** First bookable slot starting at or after `preferredStart` (e.g. the clicked free block). */
export function getDefaultSlot(freeIntervals: TimeRange[], preferredStart = 0): TimeRange | null {
  for (const interval of freeIntervals) {
    if (interval.end <= preferredStart) continue
    const start = Math.max(interval.start, preferredStart)
    const end = getDefaultEnd(start, [interval])
    if (end !== null) return { start, end }
  }
  return null
}

/**
 * Keeps the current end when it still fits the new start.
 * An unparseable or unavailable start leaves the end untouched.
 */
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

/**
 * Suggestions for the step-aligned times. A selected time is always listed, so it can be
 * highlighted: a valid off-step time (e.g. a typed or existing 10:03) as is, a time that is
 * no longer available (e.g. someone booked it meanwhile) marked as such.
 */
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

/** `freeIntervals` is null while availability is unknown: only the selection is listed, unmarked. */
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
