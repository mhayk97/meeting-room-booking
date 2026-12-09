import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Booking } from '../../domain/types'
import { DayTimeline, DayTimelineSkeleton } from './DayTimeline'

const TODAY = '2026-12-09'
const NOW = new Date(2026, 11, 9, 11, 20)

const bookings: Booking[] = [
  { id: 'a', date: TODAY, start: '09:30', end: '10:00', title: 'Daily stand-up' },
  { id: 'b', date: TODAY, start: '11:00', end: '12:00', title: 'Design review' },
  { id: 'c', date: TODAY, start: '14:00', end: '15:00' },
]

const rowTexts = () => screen.getAllByRole('listitem').map((item) => item.textContent)

describe('DayTimeline', () => {
  it('lists the day in order with booked, past and available time', () => {
    render(<DayTimeline date={TODAY} bookings={bookings} now={NOW} />)

    expect(rowTexts()).toEqual([
      expect.stringContaining('Past09:00–09:30'),
      expect.stringContaining('Booked: Daily stand-up09:30–10:00 · 30mEnded'),
      expect.stringContaining('Past10:00–11:00'),
      expect.stringContaining('Booked: Design review11:00–12:00 · 1hIn progress'),
      expect.stringContaining('Available12:00–14:00 · 2h'),
      expect.stringContaining('Booked: Untitled booking14:00–15:00'),
      expect.stringContaining('Available15:00–18:00 · 3h'),
    ])
  })

  it('summarises bookings and bookable time', () => {
    render(<DayTimeline date={TODAY} bookings={bookings} now={NOW} />)

    expect(screen.getByText('3 bookings · 5h available')).toBeInTheDocument()
  })

  it('shows no status badge on upcoming bookings', () => {
    render(<DayTimeline date={TODAY} bookings={bookings} now={NOW} />)

    const upcoming = screen.getAllByRole('listitem')[5]
    expect(upcoming).toBeDefined()
    expect(within(upcoming as HTMLElement).queryByText(/ended|in progress/i)).toBeNull()
  })

  it('labels free gaps that are too short to book', () => {
    const tight: Booking[] = [
      { id: 'a', date: '2026-12-10', start: '09:00', end: '10:00' },
      { id: 'b', date: '2026-12-10', start: '10:20', end: '18:00' },
    ]
    render(<DayTimeline date="2026-12-10" bookings={tight} now={NOW} />)

    expect(screen.getByText('Too short to book')).toBeInTheDocument()
    expect(screen.getByText('2 bookings · No time available')).toBeInTheDocument()
  })

  it('shows the whole working day as available on an empty future day', () => {
    render(<DayTimeline date="2026-12-10" bookings={[]} now={NOW} />)

    expect(screen.getByText('No bookings yet · 9h available')).toBeInTheDocument()
    expect(rowTexts()).toEqual([expect.stringContaining('Available09:00–18:00 · 9h')])
  })

  it('shows an empty past day as past time with nothing available', () => {
    render(<DayTimeline date="2026-12-08" bookings={[]} now={NOW} />)

    expect(screen.getByText('No bookings · No time available')).toBeInTheDocument()
    expect(rowTexts()).toEqual([expect.stringContaining('Past09:00–18:00')])
  })
})

describe('DayTimelineSkeleton', () => {
  it('announces loading to assistive technology', () => {
    render(<DayTimelineSkeleton />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading bookings…')
  })
})
