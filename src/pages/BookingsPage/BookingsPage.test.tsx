import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKINGS_API_PATH } from '@/features/bookings/api/contract'
import { db } from '@/mocks/db'
import { server } from '@/mocks/node'
import { API_BASE_URL } from '@/shared/api/client'
import { createQueryWrapper } from '@/test/queryWrapper'
import { BookingsPage } from './BookingsPage'

const NOW = new Date(2026, 11, 9, 11, 20)
const BOOKINGS_URL = `${API_BASE_URL}${BOOKINGS_API_PATH}`

const renderPage = (url = '/') => {
  window.history.replaceState(null, '', url)
  const { wrapper } = createQueryWrapper()
  return render(<BookingsPage />, { wrapper })
}

const schedule = () => screen.getByRole('region', { name: /^Schedule for/ })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  db.reset([
    { id: 'a', date: '2026-12-09', start: '13:00', end: '14:00', title: 'Design review' },
    { id: 'b', date: '2026-12-10', start: '10:00', end: '11:00', title: 'Sprint planning' },
  ])
})

afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

describe('BookingsPage', () => {
  it('shows a loading state, then today’s schedule', async () => {
    renderPage()

    expect(within(schedule()).getByRole('status')).toHaveTextContent('Loading bookings…')
    expect(await screen.findByText('Design review')).toBeInTheDocument()
    expect(schedule()).toHaveAccessibleName('Schedule for Wednesday, December 9')
    expect(screen.queryByText('Loading bookings…')).not.toBeInTheDocument()
  })

  it('opens the date from the URL', async () => {
    renderPage('/?date=2026-12-10')

    expect(await screen.findByText('Sprint planning')).toBeInTheDocument()
    expect(screen.getByText('Thursday, December 10')).toBeInTheDocument()
  })

  it('falls back to today for an invalid date in the URL', async () => {
    renderPage('/?date=2026-02-30')

    expect(await screen.findByText('Design review')).toBeInTheDocument()
  })

  it('navigates between days and keeps the date and other params in the URL', async () => {
    renderPage('/?simulateConflict=true')
    await screen.findByText('Design review')

    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))

    expect(await screen.findByText('Sprint planning')).toBeInTheDocument()
    const params = new URLSearchParams(window.location.search)
    expect(params.get('date')).toBe('2026-12-10')
    expect(params.get('simulateConflict')).toBe('true')

    await userEvent.click(screen.getByRole('button', { name: 'Today' }))

    expect(await screen.findByText('Design review')).toBeInTheDocument()
    expect(new URLSearchParams(window.location.search).get('date')).toBe('2026-12-09')
  })

  it('shows any future day without bookings as fully available', async () => {
    renderPage('/?date=2027-03-15')

    expect(await screen.findByText('No bookings yet · 9h available')).toBeInTheDocument()
    expect(screen.getByText('09:00–18:00 · 9h')).toBeInTheDocument()
  })

  it('shows an error with retry when loading fails, then recovers', async () => {
    server.use(
      http.get(
        BOOKINGS_URL,
        () => HttpResponse.json({ code: 'SERVER_ERROR', message: 'Boom' }, { status: 500 }),
        {
          once: true,
        },
      ),
    )
    renderPage()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent("Couldn't load bookings")

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Design review')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
