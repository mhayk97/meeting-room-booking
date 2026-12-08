import { describe, expect, it } from 'vitest'
import { getEarliestBookableMinute, getFreeIntervals, hasAvailableSlot } from './availability'
import { parseTime } from './time'
import type { Booking } from './types'

const TODAY = '2026-12-08'
const TOMORROW = '2026-12-09'
const YESTERDAY = '2026-12-07'
const NOW = new Date(2026, 11, 8, 10, 7, 30)

const at = (hours: number, minutes = 0, seconds = 0) =>
  new Date(2026, 11, 8, hours, minutes, seconds)

const booking = (id: string, start: string, end: string, date = TOMORROW): Booking => ({
  id,
  date,
  start,
  end,
})

const range = (start: string, end: string) => ({
  start: parseTime(start) ?? Number.NaN,
  end: parseTime(end) ?? Number.NaN,
})

describe('getEarliestBookableMinute', () => {
  it('returns null for past dates', () => {
    expect(getEarliestBookableMinute(YESTERDAY, NOW)).toBeNull()
  })

  it.each(['2026-13-45', '2026-02-30', 'abc', ''])('returns null for invalid date %j', (date) => {
    expect(getEarliestBookableMinute(date, NOW)).toBeNull()
  })

  it('returns the working-day start for future dates', () => {
    expect(getEarliestBookableMinute(TOMORROW, NOW)).toBe(9 * 60)
  })

  it('returns the working-day start today before 09:00', () => {
    expect(getEarliestBookableMinute(TODAY, at(7, 45))).toBe(9 * 60)
  })

  it('rounds the current minute up when it has already begun', () => {
    expect(getEarliestBookableMinute(TODAY, at(10, 7))).toBe(10 * 60 + 7)
    expect(getEarliestBookableMinute(TODAY, at(10, 7, 30))).toBe(10 * 60 + 8)
  })
})

describe('getFreeIntervals', () => {
  it('returns the whole working day when there are no bookings', () => {
    expect(getFreeIntervals(TOMORROW, [], NOW)).toEqual([range('09:00', '18:00')])
  })

  it('returns gaps between bookings regardless of input order', () => {
    const bookings = [booking('b', '13:00', '14:00'), booking('a', '10:00', '11:00')]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([
      range('09:00', '10:00'),
      range('11:00', '13:00'),
      range('14:00', '18:00'),
    ])
  })

  it('does not create empty gaps for adjacent bookings or bookings at the day edges', () => {
    const bookings = [
      booking('a', '09:00', '10:00'),
      booking('b', '10:00', '11:00'),
      booking('c', '17:00', '18:00'),
    ]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([range('11:00', '17:00')])
  })

  it('returns nothing when the day is fully booked', () => {
    const bookings = [
      booking('a', '09:00', '11:00'),
      booking('b', '11:00', '13:00'),
      booking('c', '13:00', '15:00'),
      booking('d', '15:00', '17:00'),
      booking('e', '17:00', '18:00'),
    ]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([])
  })

  it('returns nothing for past dates', () => {
    expect(getFreeIntervals(YESTERDAY, [], NOW)).toEqual([])
  })

  it('starts today from the current time', () => {
    expect(getFreeIntervals(TODAY, [], NOW)).toEqual([range('10:08', '18:00')])
  })

  it('skips a booking that is in progress today', () => {
    const bookings = [booking('a', '10:00', '11:00', TODAY)]
    expect(getFreeIntervals(TODAY, bookings, NOW)).toEqual([range('11:00', '18:00')])
  })

  it('returns nothing today after the working day', () => {
    expect(getFreeIntervals(TODAY, [], at(18, 0))).toEqual([])
    expect(getFreeIntervals(TODAY, [], at(19, 30))).toEqual([])
  })

  it('treats the excluded booking as free time', () => {
    const bookings = [booking('a', '10:00', '11:00'), booking('b', '11:00', '12:00')]
    expect(getFreeIntervals(TOMORROW, bookings, NOW, 'a')).toEqual([
      range('09:00', '11:00'),
      range('12:00', '18:00'),
    ])
  })

  it('ignores bookings on other dates', () => {
    const bookings = [booking('a', '10:00', '11:00', TODAY)]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([range('09:00', '18:00')])
  })

  it('merges overlapping and nested bookings into one busy block', () => {
    const bookings = [
      booking('a', '10:00', '12:00'),
      booking('b', '10:30', '11:00'),
      booking('c', '11:30', '13:00'),
    ]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([
      range('09:00', '10:00'),
      range('13:00', '18:00'),
    ])
  })

  it('clips bookings that extend beyond the working day', () => {
    const bookings = [booking('a', '08:00', '09:30'), booking('b', '17:00', '19:00')]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([range('09:30', '17:00')])
  })

  it('ignores bookings where start is not before end', () => {
    const bookings = [
      booking('z', '12:00', '12:00'),
      booking('i', '15:00', '13:00'),
      booking('a', '10:00', '11:00'),
    ]
    expect(getFreeIntervals(TOMORROW, bookings, NOW)).toEqual([
      range('09:00', '10:00'),
      range('11:00', '18:00'),
    ])
  })
})

describe('hasAvailableSlot', () => {
  it('is false when the only gap is shorter than 30 minutes', () => {
    const bookings = [booking('a', '09:00', '13:00'), booking('b', '13:29', '18:00')]
    expect(hasAvailableSlot(TOMORROW, bookings, NOW)).toBe(false)
  })

  it('is true when a gap is exactly 30 minutes', () => {
    const bookings = [booking('a', '09:00', '13:00'), booking('b', '13:30', '18:00')]
    expect(hasAvailableSlot(TOMORROW, bookings, NOW)).toBe(true)
  })

  it('depends on the current time today', () => {
    expect(hasAvailableSlot(TODAY, [], at(17, 30))).toBe(true)
    expect(hasAvailableSlot(TODAY, [], at(17, 30, 1))).toBe(false)
  })

  it('is false for past and invalid dates', () => {
    expect(hasAvailableSlot(YESTERDAY, [], NOW)).toBe(false)
    expect(hasAvailableSlot('2026-13-45', [], NOW)).toBe(false)
  })

  it('counts the excluded booking as free when editing', () => {
    const bookings = [booking('a', '09:00', '13:00'), booking('b', '13:00', '18:00')]
    expect(hasAvailableSlot(TOMORROW, bookings, NOW)).toBe(false)
    expect(hasAvailableSlot(TOMORROW, bookings, NOW, 'b')).toBe(true)
  })
})
