import { describe, expect, it } from 'vitest'
import { addDays, formatTime, isValidDate, parseTime, toDateKey, toLocalDateTime } from './time'

describe('parseTime', () => {
  it.each([
    ['00:00', 0],
    ['09:00', 540],
    ['17:30', 1050],
    ['23:59', 1439],
  ])('parses %s', (input, expected) => {
    expect(parseTime(input)).toBe(expected)
  })

  it.each(['24:00', '12:60', '9:00', '09:0', '0900', ' 09:00', '09:00 ', '', 'ab:cd', '09:00:00'])(
    'rejects %j',
    (input) => {
      expect(parseTime(input)).toBeNull()
    },
  )
})

describe('formatTime', () => {
  it.each([
    [0, '00:00'],
    [540, '09:00'],
    [545, '09:05'],
    [1080, '18:00'],
  ])('formats %i as %s', (input, expected) => {
    expect(formatTime(input)).toBe(expected)
  })

  it('round-trips with parseTime', () => {
    expect(formatTime(parseTime('13:45') ?? -1)).toBe('13:45')
  })
})

describe('isValidDate', () => {
  it.each(['2026-12-08', '2028-02-29', '2026-01-31', '2026-12-31'])('accepts %s', (input) => {
    expect(isValidDate(input)).toBe(true)
  })

  it.each([
    '2026-02-29', // not a leap year
    '2026-02-30',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '2026-1-05',
    '26-12-08',
    '2026/12/08',
    '',
  ])('rejects %j', (input) => {
    expect(isValidDate(input)).toBe(false)
  })
})

describe('toDateKey', () => {
  it('uses the local calendar date', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('keeps the local date right after midnight and right before the next one', () => {
    expect(toDateKey(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
    expect(toDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})

describe('addDays', () => {
  it.each([
    ['2026-12-08', 1, '2026-12-09'],
    ['2026-12-08', -1, '2026-12-07'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2026-03-29', 1, '2026-03-30'], // EU daylight saving switch
    ['2026-03-08', 1, '2026-03-09'], // US daylight saving switch
  ])('%s %+i -> %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected)
  })
})

describe('toLocalDateTime', () => {
  it('builds a local date and time', () => {
    const result = toLocalDateTime('2026-12-08', 9 * 60 + 30)
    expect(result).toEqual(new Date(2026, 11, 8, 9, 30))
  })
})
