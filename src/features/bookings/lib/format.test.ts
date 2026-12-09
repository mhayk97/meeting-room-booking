import { describe, expect, it } from 'vitest'
import { formatDayLabel, formatDuration, formatTimeRange, getRelativeDayLabel } from './format'

describe('formatDayLabel', () => {
  it('formats a date key as weekday, month and day', () => {
    expect(formatDayLabel('2026-12-09')).toBe('Wednesday, December 9')
  })
})

describe('getRelativeDayLabel', () => {
  it.each([
    ['2026-12-09', 'Today'],
    ['2026-12-10', 'Tomorrow'],
    ['2026-12-08', 'Yesterday'],
    ['2026-12-11', null],
  ])('%s is %s relative to 2026-12-09', (date, expected) => {
    expect(getRelativeDayLabel(date, '2026-12-09')).toBe(expected)
  })

  it('works across month and year boundaries', () => {
    expect(getRelativeDayLabel('2027-01-01', '2026-12-31')).toBe('Tomorrow')
    expect(getRelativeDayLabel('2026-02-28', '2026-03-01')).toBe('Yesterday')
  })
})

describe('formatDuration', () => {
  it.each([
    [5, '5m'],
    [30, '30m'],
    [60, '1h'],
    [90, '1h 30m'],
    [540, '9h'],
  ])('%i minutes is %s', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected)
  })
})

describe('formatTimeRange', () => {
  it('formats both ends as HH:mm', () => {
    expect(formatTimeRange({ start: 540, end: 605 })).toBe('09:00–10:05')
  })
})
