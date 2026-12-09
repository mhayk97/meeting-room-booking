import { describe, expect, it } from 'vitest'
import type { Booking } from '../domain/types'
import { buildDaySchedule, type ScheduleSegment } from './schedule'

const TODAY = '2026-12-09'
const at = (hours: number, minutes = 0) => new Date(2026, 11, 9, hours, minutes)

const booking = (id: string, start: string, end: string, date = TODAY): Booking => ({
  id,
  date,
  start,
  end,
})

/** Compact view of segments: kind, range and the kind-specific flag. */
const describeSegments = (segments: ScheduleSegment[]) =>
  segments.map((segment) => {
    const { start, end } = segment.range
    if (segment.kind === 'booking') return [segment.booking.id, start, end, segment.status]
    if (segment.kind === 'free') return ['free', start, end, segment.isBookable]
    return ['past', start, end]
  })

describe('buildDaySchedule', () => {
  it('returns the whole working day as free for a future date without bookings', () => {
    const schedule = buildDaySchedule('2026-12-10', [], at(12))

    expect(describeSegments(schedule.segments)).toEqual([['free', 540, 1080, true]])
    expect(schedule.bookingCount).toBe(0)
    expect(schedule.availableMinutes).toBe(540)
  })

  it('interleaves bookings and free time in order', () => {
    const bookings = [booking('b', '13:00', '14:00'), booking('a', '09:00', '10:00')]

    const schedule = buildDaySchedule(TODAY, bookings, at(8))

    expect(describeSegments(schedule.segments)).toEqual([
      ['a', 540, 600, 'upcoming'],
      ['free', 600, 780, true],
      ['b', 780, 840, 'upcoming'],
      ['free', 840, 1080, true],
    ])
    expect(schedule.bookingCount).toBe(2)
    expect(schedule.availableMinutes).toBe(180 + 240)
  })

  it('marks elapsed time today as past and splits free time at now', () => {
    const bookings = [booking('a', '09:30', '10:00'), booking('b', '11:00', '12:00')]

    const schedule = buildDaySchedule(TODAY, bookings, at(11, 20))

    expect(describeSegments(schedule.segments)).toEqual([
      ['past', 540, 570],
      ['a', 570, 600, 'ended'],
      ['past', 600, 660],
      ['b', 660, 720, 'in-progress'],
      ['free', 720, 1080, true],
    ])
  })

  it('treats a booking as in progress from its exact start and ended at its exact end', () => {
    const bookings = [booking('a', '10:00', '11:00')]

    expect(buildDaySchedule(TODAY, bookings, at(10)).segments[1]).toMatchObject({
      status: 'in-progress',
    })
    expect(buildDaySchedule(TODAY, bookings, at(11)).segments[1]).toMatchObject({
      status: 'ended',
    })
  })

  it('flags free gaps shorter than the minimum duration as not bookable', () => {
    const bookings = [booking('a', '09:00', '10:00'), booking('b', '10:20', '18:00')]

    const schedule = buildDaySchedule(TODAY, bookings, at(8))

    expect(describeSegments(schedule.segments)).toContainEqual(['free', 600, 620, false])
    expect(schedule.availableMinutes).toBe(0)
  })

  it('counts a 30-minute gap that is not on a 5-minute step', () => {
    const bookings = [booking('a', '09:00', '10:03'), booking('b', '10:33', '18:00')]

    const schedule = buildDaySchedule(TODAY, bookings, at(8))

    expect(describeSegments(schedule.segments)).toContainEqual(['free', 603, 633, true])
    expect(schedule.availableMinutes).toBe(30)
  })

  it('shows a past date as bookings plus past time only', () => {
    const bookings = [booking('a', '10:00', '11:00', '2026-12-08')]

    const schedule = buildDaySchedule('2026-12-08', bookings, at(12))

    expect(describeSegments(schedule.segments)).toEqual([
      ['past', 540, 600],
      ['a', 600, 660, 'ended'],
      ['past', 660, 1080],
    ])
    expect(schedule.availableMinutes).toBe(0)
  })

  it('marks the rest of today as past after the working day', () => {
    const schedule = buildDaySchedule(TODAY, [], at(19))

    expect(describeSegments(schedule.segments)).toEqual([['past', 540, 1080]])
  })

  it('ignores bookings for other dates and invalid bookings', () => {
    const bookings = [
      booking('other', '10:00', '11:00', '2026-12-10'),
      booking('bad', '12:00', '11:00'),
    ]

    const schedule = buildDaySchedule(TODAY, bookings, at(8))

    expect(describeSegments(schedule.segments)).toEqual([['free', 540, 1080, true]])
    expect(schedule.bookingCount).toBe(0)
  })
})
