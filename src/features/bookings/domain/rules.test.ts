import { describe, expect, it } from 'vitest'
import {
  canModifyBooking,
  checkDuration,
  findOverlappingBooking,
  isInPast,
  isWithinWorkingHours,
  normalizeTitle,
  rangesOverlap,
  toTimeRange,
  validateBookingInput,
} from './rules'
import { parseTime } from './time'
import type { Booking, BookingErrorCode, BookingInput } from './types'

const TODAY = '2026-12-08'
const TOMORROW = '2026-12-09'
const YESTERDAY = '2026-12-07'
const NOW = new Date(2026, 11, 8, 10, 7, 30)

const booking = (id: string, start: string, end: string, date = TOMORROW): Booking => ({
  id,
  date,
  start,
  end,
})

const input = (overrides: Partial<BookingInput> = {}): BookingInput => ({
  date: TOMORROW,
  start: '10:00',
  end: '11:00',
  ...overrides,
})

const codes = (value: BookingInput, bookings: Booking[] = [], excludeId?: string) =>
  validateBookingInput(value, bookings, NOW, excludeId).map((error) => error.code)

describe('rangesOverlap', () => {
  const range = { start: 600, end: 660 }

  it('treats touching boundaries as not overlapping', () => {
    expect(rangesOverlap(range, { start: 660, end: 720 })).toBe(false)
    expect(rangesOverlap(range, { start: 540, end: 600 })).toBe(false)
  })

  it.each([
    ['partial at start', { start: 570, end: 610 }],
    ['partial at end', { start: 650, end: 700 }],
    ['contained', { start: 610, end: 650 }],
    ['containing', { start: 540, end: 720 }],
    ['identical', { start: 600, end: 660 }],
  ])('detects %s overlap', (_, other) => {
    expect(rangesOverlap(range, other)).toBe(true)
  })
})

describe('isWithinWorkingHours', () => {
  it.each([
    ['08:59', 539, false],
    ['09:00', 540, true],
    ['18:00', 1080, true],
    ['18:01', 1081, false],
  ])('%s (%i) -> %s', (_, minutes, expected) => {
    expect(isWithinWorkingHours(minutes)).toBe(expected)
  })
})

describe('checkDuration', () => {
  it.each([
    [29, 'TOO_SHORT'],
    [30, null],
    [120, null],
    [121, 'TOO_LONG'],
  ])('%i minutes -> %s', (minutes, expected) => {
    expect(checkDuration({ start: 600, end: 600 + minutes })).toBe(expected)
  })
})

describe('toTimeRange', () => {
  it('parses a valid slot', () => {
    expect(toTimeRange({ start: '10:00', end: '10:30' })).toEqual({ start: 600, end: 630 })
  })

  it.each([
    ['zero-length', '10:00', '10:00'],
    ['inverted', '11:00', '10:00'],
    ['invalid time', '10:00', '25:00'],
  ])('returns null when the slot is %s', (_, start, end) => {
    expect(toTimeRange({ start, end })).toBeNull()
  })
})

describe('findOverlappingBooking', () => {
  const existing = [booking('a', '10:00', '11:00'), booking('b', '12:00', '13:00')]
  const find = (start: string, end: string, bookings = existing, excludeId?: string) =>
    findOverlappingBooking(
      TOMORROW,
      { start: parseTime(start) ?? Number.NaN, end: parseTime(end) ?? Number.NaN },
      bookings,
      excludeId,
    )

  it('returns the overlapping booking', () => {
    expect(find('10:30', '11:30')?.id).toBe('a')
  })

  it('allows a slot between two bookings that touches both', () => {
    expect(find('11:00', '12:00')).toBeUndefined()
  })

  it('ignores the excluded booking (edit does not conflict with itself)', () => {
    expect(find('10:15', '11:00', existing, 'a')).toBeUndefined()
  })

  it('still detects other bookings when one is excluded', () => {
    expect(find('10:30', '12:30', existing, 'a')?.id).toBe('b')
  })

  it('ignores bookings on other dates', () => {
    expect(find('10:00', '11:00', [booking('c', '10:00', '11:00', TODAY)])).toBeUndefined()
  })

  it('ignores existing bookings where start is not before end', () => {
    const invalid = [booking('z', '10:30', '10:30'), booking('i', '11:00', '10:00')]
    expect(find('10:00', '11:00', invalid)).toBeUndefined()
  })

  it.each([
    ['zero-length', '10:30', '10:30'],
    ['inverted', '10:45', '10:15'],
  ])('never reports an overlap when the range is %s', (_, start, end) => {
    expect(find(start, end)).toBeUndefined()
  })
})

describe('isInPast', () => {
  it('is false at exactly now (a new booking may start now) and true one minute before', () => {
    const now = new Date(2026, 11, 8, 10, 7)
    expect(isInPast(TODAY, 10 * 60 + 7, now)).toBe(false)
    expect(isInPast(TODAY, 10 * 60 + 6, now)).toBe(true)
  })

  it('treats a minute that has already begun as past', () => {
    expect(isInPast(TODAY, 10 * 60 + 7, NOW)).toBe(true)
    expect(isInPast(TODAY, 10 * 60 + 8, NOW)).toBe(false)
  })

  it('handles other dates', () => {
    expect(isInPast(YESTERDAY, 17 * 60, NOW)).toBe(true)
    expect(isInPast(TOMORROW, 9 * 60, NOW)).toBe(false)
  })
})

describe('canModifyBooking', () => {
  it.each([
    ['future booking today', true, booking('a', '11:00', '12:00', TODAY)],
    ['booking tomorrow', true, booking('a', '09:00', '10:00')],
    ['booking in progress', false, booking('a', '10:00', '11:00', TODAY)],
    ['finished booking today', false, booking('a', '09:00', '09:30', TODAY)],
    ['booking on a past date', false, booking('a', '15:00', '16:00', YESTERDAY)],
  ])('%s -> %s', (_, expected, value) => {
    expect(canModifyBooking(value, NOW)).toBe(expected)
  })

  it('becomes read-only exactly at the start time', () => {
    const value = booking('a', '11:00', '12:00', TODAY)
    expect(canModifyBooking(value, new Date(2026, 11, 8, 10, 59, 59))).toBe(true)
    expect(canModifyBooking(value, new Date(2026, 11, 8, 11, 0))).toBe(false)
  })

  it.each([
    ['invalid date', booking('a', '11:00', '12:00', '2026-02-30')],
    ['malformed date', booking('a', '11:00', '12:00', 'abc')],
    ['invalid start time', booking('a', '25:00', '26:00')],
  ])('is false for a booking with %s', (_, value) => {
    expect(canModifyBooking(value, NOW)).toBe(false)
  })
})

describe('normalizeTitle', () => {
  it('trims and turns empty titles into undefined', () => {
    expect(normalizeTitle('  Standup  ')).toBe('Standup')
    expect(normalizeTitle('   ')).toBeUndefined()
    expect(normalizeTitle('')).toBeUndefined()
    expect(normalizeTitle(undefined)).toBeUndefined()
  })
})

describe('validateBookingInput', () => {
  it('accepts a valid booking', () => {
    expect(codes(input())).toEqual([])
  })

  it.each([
    ['09:00', '09:30'],
    ['17:30', '18:00'],
    ['16:00', '18:00'],
  ])('accepts working-day boundaries %s-%s', (start, end) => {
    expect(codes(input({ start, end }))).toEqual([])
  })

  it('rejects times outside the working day', () => {
    expect(codes(input({ start: '08:55', end: '09:30' }))).toEqual(['OUTSIDE_WORKING_HOURS'])
    expect(codes(input({ start: '17:30', end: '18:05' }))).toEqual(['OUTSIDE_WORKING_HOURS'])
  })

  it.each([
    ['entirely after the working day', '18:30', '19:00'],
    ['entirely before the working day', '07:00', '08:00'],
  ])('flags both start and end when the slot is %s', (_, start, end) => {
    const errors = validateBookingInput(input({ start, end }), [], NOW)
    expect(errors).toEqual([
      { code: 'OUTSIDE_WORKING_HOURS', field: 'start' },
      { code: 'OUTSIDE_WORKING_HOURS', field: 'end' },
    ])
  })

  it('rejects start equal to or after end without a duration error', () => {
    expect(codes(input({ start: '11:00', end: '11:00' }))).toEqual(['START_NOT_BEFORE_END'])
    expect(codes(input({ start: '12:00', end: '11:00' }))).toEqual(['START_NOT_BEFORE_END'])
  })

  it('reports only START_NOT_BEFORE_END for an inverted slot inside an existing booking', () => {
    const existing = [booking('a', '10:00', '11:00')]
    expect(codes(input({ start: '10:45', end: '10:15' }), existing)).toEqual([
      'START_NOT_BEFORE_END',
    ])
  })

  it.each<[string, string, BookingErrorCode[]]>([
    ['10:00', '10:25', ['TOO_SHORT']],
    ['10:00', '10:30', []],
    ['10:00', '12:00', []],
    ['10:00', '12:05', ['TOO_LONG']],
  ])('checks duration %s-%s', (start, end, expected) => {
    expect(codes(input({ start, end }))).toEqual(expected)
  })

  it('rejects past dates', () => {
    expect(codes(input({ date: YESTERDAY }))).toEqual(['PAST_DATE'])
  })

  it('allows booking the start of the working day today before 09:00', () => {
    const earlyMorning = new Date(2026, 11, 8, 7, 30)
    const errors = validateBookingInput(
      input({ date: TODAY, start: '09:00', end: '09:30' }),
      [],
      earlyMorning,
    )
    expect(errors).toEqual([])
  })

  it('rejects past time today but allows later slots', () => {
    expect(codes(input({ date: TODAY, start: '10:00', end: '11:00' }))).toEqual(['PAST_TIME'])
    expect(codes(input({ date: TODAY, start: '10:30', end: '11:00' }))).toEqual([])
  })

  it('reports overlaps and allows touching boundaries', () => {
    const existing = [booking('a', '10:00', '11:00')]
    expect(codes(input({ start: '10:30', end: '11:30' }), existing)).toEqual(['OVERLAP'])
    expect(codes(input({ start: '11:00', end: '12:00' }), existing)).toEqual([])
  })

  it('does not conflict with the booking being edited', () => {
    const existing = [booking('a', '10:00', '11:00')]
    expect(codes(input({ start: '10:30', end: '11:30' }), existing, 'a')).toEqual([])
  })

  it('validates the title length after trimming', () => {
    expect(codes(input({ title: `  ${'a'.repeat(100)}  ` }))).toEqual([])
    expect(codes(input({ title: 'a'.repeat(101) }))).toEqual(['TITLE_TOO_LONG'])
    expect(codes(input({ title: '   ' }))).toEqual([])
  })

  it('stops at format errors but still reports the title', () => {
    expect(codes(input({ date: '2026-02-30', title: 'a'.repeat(101) }))).toEqual([
      'TITLE_TOO_LONG',
      'INVALID_DATE',
    ])
    expect(codes(input({ start: '9:00', end: '25:00' }))).toEqual(['INVALID_TIME', 'INVALID_TIME'])
  })

  it('attaches each error to the related field', () => {
    const errors = validateBookingInput(
      input({ date: TODAY, start: '08:00', end: '11:00' }),
      [],
      NOW,
    )
    expect(errors).toEqual([
      { code: 'OUTSIDE_WORKING_HOURS', field: 'start' },
      { code: 'TOO_LONG', field: 'end' },
      { code: 'PAST_TIME', field: 'start' },
    ])
  })
})
