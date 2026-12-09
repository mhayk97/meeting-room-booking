import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Booking } from '../../domain/types'
import { DayTimeline, DayTimelineSkeleton } from './DayTimeline'

const TODAY = '2026-12-09'
const NOW = new Date(2026, 11, 9, 11, 20)

const bookings: Booking[] = [
  { id: 'a', date: TODAY, start: '09:30', end: '10:00', title: 'Daily stand-up' },
  { id: 'b', date: TODAY, start: '11:00', end: '12:00', title: 'Design review' },
  { id: 'c', date: TODAY, start: '14:00', end: '15:00' },
]

function renderTimeline(date: string, dayBookings: Booking[]) {
  const actions = { onCreate: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() }
  render(<DayTimeline date={date} bookings={dayBookings} now={NOW} {...actions} />)
  return actions
}

const rowTexts = () => screen.getAllByRole('listitem').map((item) => item.textContent)

describe('DayTimeline', () => {
  it('lists the day in order with booked, past and available time', () => {
    renderTimeline(TODAY, bookings)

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
    renderTimeline(TODAY, bookings)

    expect(screen.getByText('3 bookings · 5h available')).toBeInTheDocument()
  })

  it('opens creation from an available block with its range', async () => {
    const user = userEvent.setup()
    const { onCreate } = renderTimeline(TODAY, bookings)

    await user.click(screen.getByRole('button', { name: 'Book a time between 12:00–14:00' }))

    expect(onCreate).toHaveBeenCalledWith({ start: 12 * 60, end: 14 * 60 })
  })

  it('offers edit and delete only for upcoming bookings', async () => {
    const user = userEvent.setup()
    const { onEdit, onDelete } = renderTimeline(TODAY, bookings)

    expect(screen.queryByRole('button', { name: /daily stand-up/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /design review/i })).toBeNull()

    const upcoming = screen.getAllByRole('listitem')[5] as HTMLElement
    expect(within(upcoming).queryByText(/ended|in progress/i)).toBeNull()

    await user.click(within(upcoming).getByRole('button', { name: 'Edit booking 14:00–15:00' }))
    await user.click(within(upcoming).getByRole('button', { name: 'Delete booking 14:00–15:00' }))

    expect(onEdit).toHaveBeenCalledWith(bookings[2])
    expect(onDelete).toHaveBeenCalledWith(bookings[2])
  })

  it('offers a 30-minute gap that is not on a 5-minute step', async () => {
    const user = userEvent.setup()
    const tight: Booking[] = [
      { id: 'a', date: '2026-12-10', start: '09:00', end: '10:03' },
      { id: 'b', date: '2026-12-10', start: '10:33', end: '18:00' },
    ]
    const { onCreate } = renderTimeline('2026-12-10', tight)

    expect(screen.getByText('2 bookings · 30m available')).toBeInTheDocument()
    expect(screen.queryByText('Too short to book')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Book a time between 10:03–10:33' }))

    expect(onCreate).toHaveBeenCalledWith({ start: 10 * 60 + 3, end: 10 * 60 + 33 })
  })

  it('shows the whole working day as available on an empty future day', () => {
    renderTimeline('2026-12-10', [])

    expect(screen.getByText('No bookings yet · 9h available')).toBeInTheDocument()
    expect(rowTexts()).toEqual([expect.stringContaining('Available09:00–18:00 · 9h')])
  })

  it('shows an empty past day as past time with nothing available', () => {
    renderTimeline('2026-12-08', [])

    expect(screen.getByText('No bookings · No time available')).toBeInTheDocument()
    expect(rowTexts()).toEqual([expect.stringContaining('Past09:00–18:00')])
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('DayTimelineSkeleton', () => {
  it('announces loading to assistive technology', () => {
    render(<DayTimelineSkeleton />)

    expect(screen.getByRole('status')).toHaveTextContent('Loading bookings…')
  })
})
