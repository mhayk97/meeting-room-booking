import { describe, expect, it } from 'vitest'
import { formatTime } from '../domain/time'
import type { Booking, TimeRange } from '../domain/types'
import {
  adjustEndForStart,
  buildEndOptions,
  buildStartOptions,
  buildTimeFieldOptions,
  getDefaultEnd,
  getDefaultSlot,
  hasBookableTime,
  isAvailableEnd,
  isAvailableStart,
  matchesTimeQuery,
  normalizeTimeInput,
} from './timeOptions'

const t = (time: string) => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number)
  return hours * 60 + minutes
}
const free = (start: string, end: string): TimeRange => ({ start: t(start), end: t(end) })
const times = (values: number[]) => values.map(formatTime)

describe('normalizeTimeInput', () => {
  it('trims a valid HH:mm and leaves everything else unchanged', () => {
    expect(normalizeTimeInput(' 10:03 ')).toBe('10:03')
    expect(normalizeTimeInput('09:30')).toBe('09:30')
    expect(normalizeTimeInput('9')).toBe('9')
    expect(normalizeTimeInput('930')).toBe('930')
    expect(normalizeTimeInput('9.30')).toBe('9.30')
    expect(normalizeTimeInput('10:60')).toBe('10:60')
    expect(normalizeTimeInput('24:00')).toBe('24:00')
    expect(normalizeTimeInput('abc')).toBe('abc')
    expect(normalizeTimeInput('')).toBe('')
  })
})

describe('matchesTimeQuery', () => {
  it('matches the start of an HH:mm suggestion', () => {
    expect(matchesTimeQuery('10:05', '10:0')).toBe(true)
    expect(matchesTimeQuery('14:03', '14:03')).toBe(true)
    expect(matchesTimeQuery('09:30', '9')).toBe(false)
    expect(matchesTimeQuery('10:30', 'abc')).toBe(false)
  })
})

describe('buildStartOptions', () => {
  it('offers 5-minute steps that leave at least 30 minutes in the interval', () => {
    expect(times(buildStartOptions([free('10:00', '10:45')]))).toEqual([
      '10:00',
      '10:05',
      '10:10',
      '10:15',
    ])
  })

  it('rounds unaligned interval starts up to the next step', () => {
    expect(times(buildStartOptions([free('10:03', '10:40')]))).toEqual(['10:05', '10:10'])
  })

  it('offers nothing for a 30-minute gap that is not step-aligned', () => {
    expect(buildStartOptions([free('10:03', '10:33')])).toEqual([])
  })

  it('offers exactly one start for an aligned 30-minute gap', () => {
    expect(times(buildStartOptions([free('10:00', '10:30')]))).toEqual(['10:00'])
  })

  it('combines several intervals in order', () => {
    expect(times(buildStartOptions([free('09:00', '09:30'), free('17:25', '18:00')]))).toEqual([
      '09:00',
      '17:25',
      '17:30',
    ])
  })
})

describe('buildEndOptions', () => {
  it('runs from 30 minutes to 2 hours after the start', () => {
    const ends = times(buildEndOptions(t('10:00'), [free('09:00', '18:00')]))

    expect(ends[0]).toBe('10:30')
    expect(ends.at(-1)).toBe('12:00')
    expect(ends).toHaveLength(19)
  })

  it('stops at the end of the free interval (next booking or 18:00)', () => {
    expect(times(buildEndOptions(t('16:45'), [free('16:00', '17:30')]))).toEqual([
      '17:15',
      '17:20',
      '17:25',
      '17:30',
    ])
  })

  it('returns nothing for a start outside every free interval', () => {
    expect(buildEndOptions(t('12:00'), [free('09:00', '11:00')])).toEqual([])
  })
})

describe('getDefaultEnd / getDefaultSlot', () => {
  it('defaults to one hour when it fits', () => {
    expect(getDefaultEnd(t('10:00'), [free('09:00', '18:00')])).toBe(t('11:00'))
  })

  it('falls back to the longest possible booking', () => {
    expect(getDefaultEnd(t('10:00'), [free('10:00', '10:40')])).toBe(t('10:40'))
  })

  it('uses the exact free minutes, not the 5-minute suggestion step', () => {
    expect(getDefaultEnd(t('10:07'), [free('10:07', '10:40')])).toBe(t('10:40'))
    expect(getDefaultSlot([free('10:00', '18:00')], t('10:07'))).toEqual(free('10:07', '11:07'))
  })

  it('uses the exact start of a free interval, including one that is not on a 5-minute step', () => {
    const intervals = [free('09:00', '10:00'), free('13:03', '18:00')]

    expect(getDefaultSlot(intervals)).toEqual(free('09:00', '10:00'))
    expect(getDefaultSlot(intervals, t('13:03'))).toEqual(free('13:03', '14:03'))
    expect(getDefaultSlot([free('10:03', '10:33')])).toEqual(free('10:03', '10:33'))
  })

  it('returns null when the only gap is shorter than 30 minutes', () => {
    expect(getDefaultSlot([free('10:03', '10:32')])).toBeNull()
  })
})

describe('adjustEndForStart', () => {
  const intervals = [free('09:00', '12:00')]

  it('keeps an end that is still valid', () => {
    expect(adjustEndForStart('10:00', '11:30', intervals)).toBe('11:30')
    expect(adjustEndForStart('10:05', '11:03', intervals)).toBe('11:03')
  })

  it('replaces an end that became invalid with the default', () => {
    expect(adjustEndForStart('11:00', '10:30', intervals)).toBe('12:00')
    expect(adjustEndForStart('11:20', '10:30', intervals)).toBe('12:00')
    expect(adjustEndForStart('09:00', '11:30', intervals)).toBe('10:00')
  })

  it('leaves the end unchanged when the start is not a bookable time', () => {
    expect(adjustEndForStart('14', '11:00', intervals)).toBe('11:00')
    expect(adjustEndForStart('08:00', '11:00', intervals)).toBe('11:00')
  })
})

describe('isAvailableStart / isAvailableEnd', () => {
  const intervals = [free('10:03', '11:03')]

  it('accepts any minute that leaves a valid booking inside a free interval', () => {
    expect(isAvailableStart(t('10:03'), intervals)).toBe(true)
    expect(isAvailableStart(t('10:33'), intervals)).toBe(true)
    expect(isAvailableStart(t('10:34'), intervals)).toBe(false)
    expect(isAvailableStart(t('10:00'), intervals)).toBe(false)
  })

  it('accepts ends from the minimum duration up to the interval end', () => {
    expect(isAvailableEnd(t('10:03'), t('11:03'), intervals)).toBe(true)
    expect(isAvailableEnd(t('10:03'), t('10:32'), intervals)).toBe(false)
    expect(isAvailableEnd(t('10:03'), t('11:04'), intervals)).toBe(false)
    expect(isAvailableEnd(t('09:00'), t('12:00'), [free('09:00', '18:00')])).toBe(false)
  })
})

describe('hasBookableTime', () => {
  const now = new Date(2026, 11, 9, 8, 0)
  const booking = (start: string, end: string): Booking => ({
    id: start,
    date: '2026-12-09',
    start,
    end,
  })

  it('is true when a 30-minute gap exists, even off the 5-minute step', () => {
    expect(hasBookableTime('2026-12-09', [booking('09:00', '17:30')], now)).toBe(true)
    const offStep = [booking('09:00', '10:03'), booking('10:33', '18:00')]
    expect(hasBookableTime('2026-12-09', offStep, now)).toBe(true)
  })

  it('is false when the only gap is shorter than 30 minutes', () => {
    const bookings = [booking('09:00', '10:03'), booking('10:32', '18:00')]
    expect(hasBookableTime('2026-12-09', bookings, now)).toBe(false)
  })

  it('is false for past dates', () => {
    expect(hasBookableTime('2026-12-08', [], now)).toBe(false)
  })
})

describe('buildTimeFieldOptions', () => {
  const intervals = [free('09:00', '10:00'), free('11:00', '12:00')]
  const values = (options: { value: string }[]) => options.map((option) => option.value)

  it('builds start options and end options for the selected start', () => {
    const { startOptions, endOptions } = buildTimeFieldOptions(intervals, '11:00', '12:00')

    expect(values(startOptions)).toContain('09:30')
    expect(values(startOptions)).toContain('11:30')
    expect(values(endOptions)).toEqual(times(buildEndOptions(t('11:00'), intervals)))
  })

  it('keeps an unavailable selection visible and marks it', () => {
    const { startOptions, endOptions } = buildTimeFieldOptions(intervals, '10:15', '10:45')

    expect(startOptions).toContainEqual({ value: '10:15', label: '10:15 (unavailable)' })
    expect(endOptions).toEqual([{ value: '10:45', label: '10:45 (unavailable)' }])
    expect(values(startOptions)).toEqual([...values(startOptions)].sort())
  })

  it('does not mark valid off-step times, e.g. an existing 10:03–11:03 booking', () => {
    const { startOptions, endOptions } = buildTimeFieldOptions(
      [free('09:00', '12:00')],
      '10:03',
      '11:03',
    )

    expect(startOptions).toContainEqual({ value: '10:03', label: '10:03' })
    expect(endOptions).toContainEqual({ value: '11:03', label: '11:03' })
    expect(values(endOptions)[0]).toBe('10:33')
  })

  it('marks an off-step time that does not fit', () => {
    const { startOptions, endOptions } = buildTimeFieldOptions(
      [free('09:00', '10:30')],
      '10:03',
      '11:03',
    )

    expect(startOptions).toContainEqual({ value: '10:03', label: '10:03 (unavailable)' })
    expect(endOptions).toEqual([{ value: '11:03', label: '11:03 (unavailable)' }])
  })

  it('shows only the selected values, unmarked, while availability is unknown', () => {
    expect(buildTimeFieldOptions(null, '10:00', '11:00')).toEqual({
      startOptions: [{ value: '10:00', label: '10:00' }],
      endOptions: [{ value: '11:00', label: '11:00' }],
    })
  })

  it('has no placeholder entries for empty selections', () => {
    expect(buildTimeFieldOptions(null, '', '')).toEqual({ startOptions: [], endOptions: [] })
  })
})
