import {
  fireEvent,
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BOOKINGS_API_PATH } from '@/features/bookings/api/contract'
import { armConflictSimulation } from '@/mocks/conflictSimulation'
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

const dialog = () => screen.getByRole('dialog')
const field = (name: string) => within(dialog()).getByLabelText(name)
const submitButton = (name: string) => within(dialog()).getByRole('button', { name })

describe('BookingsPage: creating', () => {
  it('creates a booking from the header with the first free slot preselected', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')

    await user.click(screen.getByRole('button', { name: 'New booking' }))

    expect(dialog()).toHaveAccessibleName('New booking')
    expect(field('Date')).toHaveValue('2026-12-09')
    expect(field('Start')).toHaveValue('11:20')
    expect(field('End')).toHaveValue('12:20')

    await user.type(field('Title'), 'Team sync')
    await user.click(submitButton('Create booking'))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(await screen.findByText('Team sync')).toBeInTheDocument()
    expect(db.listByDate('2026-12-09')).toContainEqual(
      expect.objectContaining({ start: '11:20', end: '12:20', title: 'Team sync' }),
    )
  })

  it('preselects the clicked free block', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')

    await user.click(screen.getByRole('button', { name: 'Book a time between 14:00–18:00' }))

    expect(field('Start')).toHaveValue('14:00')
    expect(field('End')).toHaveValue('15:00')
  })

  it('preselects an exact free interval that is not on the 5-minute step', async () => {
    db.reset([
      { id: 'a', date: '2026-12-09', start: '11:20', end: '12:03' },
      { id: 'b', date: '2026-12-09', start: '12:33', end: '18:00' },
    ])
    const user = userEvent.setup()
    renderPage()

    await user.click(await screen.findByRole('button', { name: 'Book a time between 12:03–12:33' }))

    expect(field('Start')).toHaveValue('12:03')
    expect(field('End')).toHaveValue('12:33')
  })

  it('validates a time when it is committed and clears the format error once the draft is valid', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    const formatError = () => within(dialog()).queryByText('Enter a time, e.g. 09:30.')

    await user.clear(field('Start'))
    await user.type(field('Start'), '14')
    expect(formatError()).not.toBeInTheDocument()

    await user.tab()

    expect(formatError()).toBeInTheDocument()

    await user.type(field('Start'), 'a')
    expect(field('Start')).toHaveValue('14')
    expect(formatError()).toBeInTheDocument()

    await user.type(field('Start'), ':3')
    expect(field('Start')).toHaveValue('14:3')
    expect(formatError()).toBeInTheDocument()

    await user.type(field('Start'), '0')
    expect(field('Start')).toHaveValue('14:30')
    expect(formatError()).not.toBeInTheDocument()

    await user.tab()

    expect(field('Start')).toHaveValue('14:30')
    expect(formatError()).not.toBeInTheDocument()
  })

  it('keeps a booking-rule error until the corrected time is committed', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'Book a time between 14:00–18:00' }))

    await user.clear(field('Start'))
    await user.type(field('Start'), '13:30')
    await user.tab()

    const overlap = () => within(dialog()).queryByText('This time overlaps another booking.')
    expect(overlap()).toBeInTheDocument()

    await user.clear(field('Start'))
    await user.type(field('Start'), '15:00')
    expect(field('Start')).toHaveValue('15:00')
    expect(overlap()).toBeInTheDocument()

    await user.tab()

    expect(field('Start')).toHaveValue('15:00')
    expect(field('End')).toHaveValue('16:00')
    expect(overlap()).not.toBeInTheDocument()
  })

  it('accepts a typed minute that is not on the 5-minute step', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'New booking' }))

    await user.clear(field('Start'))
    await user.type(field('Start'), '14:07')

    expect(field('End')).toHaveValue('12:20')

    await user.keyboard('{Enter}')

    expect(field('Start')).toHaveValue('14:07')
    expect(field('End')).toHaveValue('15:07')

    await user.click(submitButton('Create booking'))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(db.listByDate('2026-12-09')).toContainEqual(
      expect.objectContaining({ start: '14:07', end: '15:07' }),
    )
  })

  it('disables the fields while the booking is being saved', async () => {
    const user = userEvent.setup()
    server.use(
      http.post(BOOKINGS_URL, async () => {
        await delay(400)
        return HttpResponse.json(
          { id: 'new', date: '2026-12-09', start: '11:20', end: '12:20' },
          { status: 201 },
        )
      }),
    )
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    await user.click(submitButton('Create booking'))

    expect(field('Date')).toBeDisabled()
    expect(field('Start')).toBeDisabled()
    expect(field('End')).toBeDisabled()
    expect(field('Title')).toBeDisabled()

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
  })

  it('disables creating when no slot is left', async () => {
    db.reset([{ id: 'x', date: '2026-12-09', start: '11:00', end: '18:00' }])
    renderPage()
    await screen.findByText('Untitled booking')

    expect(screen.getByRole('button', { name: 'New booking' })).toBeDisabled()
  })

  it('validates on the client before sending', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'New booking' }))

    await user.click(field('Title'))
    await user.paste('x'.repeat(101))
    await user.click(submitButton('Create booking'))

    expect(await within(dialog()).findByText('Title can be at most 100 characters.')).toBeVisible()
    expect(db.listByDate('2026-12-09')).toHaveLength(1)
  })

  it('keeps the input after a 409, then saves another free time', async () => {
    const user = userEvent.setup()
    armConflictSimulation()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    await user.type(field('Title'), 'Team sync')

    await user.click(submitButton('Create booking'))

    const alert = await within(dialog()).findByRole('alert')
    expect(alert).toHaveTextContent('This time was just booked')
    expect(field('Title')).toHaveValue('Team sync')
    expect(field('Start')).toHaveValue('11:20')
    expect(await within(dialog()).findAllByText('This time overlaps another booking.')).not.toEqual(
      [],
    )
    expect(screen.getByText('Booked by someone else')).toBeInTheDocument()

    await user.click(field('Start'))
    await user.click(screen.getByRole('option', { name: '14:00' }))

    expect(field('Start')).toHaveValue('14:00')
    expect(field('End')).toHaveValue('15:00')

    await user.click(submitButton('Create booking'))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(await screen.findByText('Team sync')).toBeInTheDocument()
    expect(screen.getByText('Booked by someone else')).toBeInTheDocument()
    expect(db.listByDate('2026-12-09')).toContainEqual(
      expect.objectContaining({ start: '14:00', end: '15:00', title: 'Team sync' }),
    )
  })

  it('blocks submitting when the refresh after a 409 fails, until it is reloaded', async () => {
    const user = userEvent.setup()
    armConflictSimulation()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'New booking' }))
    server.use(
      http.get(
        BOOKINGS_URL,
        () => HttpResponse.json({ code: 'SERVER_ERROR', message: 'Boom' }, { status: 500 }),
        { once: true },
      ),
    )

    await user.click(submitButton('Create booking'))

    expect(
      await within(dialog()).findByText("Couldn't check availability for this date"),
    ).toBeInTheDocument()
    expect(dialog()).toHaveTextContent("the latest schedule couldn't be loaded")
    expect(dialog()).not.toHaveTextContent('has been refreshed')
    expect(submitButton('Create booking')).toBeDisabled()

    await user.click(within(dialog()).getByRole('button', { name: 'Try again' }))

    expect(await within(dialog()).findByText(/has been refreshed/)).toBeInTheDocument()
    expect(within(dialog()).getAllByText('This time overlaps another booking.')).not.toEqual([])
    expect(submitButton('Create booking')).toBeEnabled()
  })
})

describe('BookingsPage: editing', () => {
  it('moves a booking to another date and follows it there', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'Edit Design review' }))

    expect(dialog()).toHaveAccessibleName('Edit booking')
    expect(submitButton('Save changes')).toBeDisabled()

    fireEvent.change(field('Date'), { target: { value: '2026-12-10' } })

    expect(within(dialog()).getByText('Checking availability…')).toBeInTheDocument()
    expect(submitButton('Save changes')).toBeDisabled()
    await waitFor(() => expect(submitButton('Save changes')).toBeEnabled())

    await user.click(submitButton('Save changes'))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(new URLSearchParams(window.location.search).get('date')).toBe('2026-12-10')
    expect(await screen.findByText('Design review')).toBeInTheDocument()
    expect(screen.getByText('Sprint planning')).toBeInTheDocument()
    expect(db.findById('a')).toMatchObject({ date: '2026-12-10', start: '13:00' })
  })

  it('keeps the edit open after a 409 on the new date', async () => {
    const user = userEvent.setup()
    armConflictSimulation()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'Edit Design review' }))

    fireEvent.change(field('Date'), { target: { value: '2026-12-10' } })
    await waitFor(() => expect(submitButton('Save changes')).toBeEnabled())

    await user.click(submitButton('Save changes'))

    const alert = await within(dialog()).findByRole('alert')
    expect(alert).toHaveTextContent('This time was just booked')
    expect(field('Date')).toHaveValue('2026-12-10')
    expect(field('Start')).toHaveValue('13:00')
    expect(field('End')).toHaveValue('14:00')
    expect(await within(dialog()).findAllByText('This time overlaps another booking.')).not.toEqual(
      [],
    )
    expect(new URLSearchParams(window.location.search).get('date')).toBeNull()
    expect(screen.getByText('Design review')).toBeInTheDocument()
    expect(db.findById('a')).toMatchObject({ date: '2026-12-09', start: '13:00', end: '14:00' })
    expect(db.listByDate('2026-12-10')).toContainEqual(
      expect.objectContaining({ start: '13:00', end: '14:00', title: 'Booked by someone else' }),
    )
  })

  it('validates against the bookings of the new date', async () => {
    db.insert({ date: '2026-12-10', start: '13:30', end: '14:30', title: 'Retro' })
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'Edit Design review' }))

    fireEvent.change(field('Date'), { target: { value: '2026-12-10' } })
    await waitFor(() => expect(submitButton('Save changes')).toBeEnabled())

    await user.click(field('Start'))
    expect(screen.getByRole('option', { name: '13:00' })).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{Escape}')

    await user.click(field('End'))
    expect(screen.getByRole('option', { name: '14:00 (unavailable)' })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await user.click(submitButton('Save changes'))

    expect(await within(dialog()).findAllByText('This time overlaps another booking.')).not.toEqual(
      [],
    )
    expect(db.findById('a')).toMatchObject({ date: '2026-12-09' })
  })

  it('keeps valid times that are not on the 5-minute step', async () => {
    db.insert({ date: '2026-12-10', start: '14:03', end: '15:03', title: 'Off-step' })
    const user = userEvent.setup()
    renderPage('/?date=2026-12-10')
    await screen.findByText('Off-step')

    await user.click(screen.getByRole('button', { name: 'Edit Off-step' }))

    expect(field('Start')).toHaveValue('14:03')
    expect(field('End')).toHaveValue('15:03')

    await user.click(field('Start'))
    expect(screen.getByRole('option', { name: '14:03' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /unavailable/ })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    await user.click(field('End'))
    expect(screen.getByRole('option', { name: '15:03' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /unavailable/ })).not.toBeInTheDocument()

    await user.type(field('Title'), ' v2')
    await user.click(submitButton('Save changes'))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'))
    expect(await screen.findByText('Off-step v2')).toBeInTheDocument()
  })

  it('explains when the booking has started meanwhile', async () => {
    server.use(
      http.patch(
        `${BOOKINGS_URL}/:id`,
        () =>
          HttpResponse.json(
            { code: 'BOOKING_LOCKED', message: 'Locked' },
            {
              status: 403,
            },
          ),
        { once: true },
      ),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')
    await user.click(screen.getByRole('button', { name: 'Edit Design review' }))

    await user.type(field('Title'), ' v2')
    await user.click(submitButton('Save changes'))

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'This booking has already started',
    )
    expect(submitButton('Save changes')).toBeDisabled()
  })
})

describe('BookingsPage: deleting', () => {
  it('deletes a booking after confirmation', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')

    await user.click(screen.getByRole('button', { name: 'Delete Design review' }))
    const confirm = screen.getByRole('alertdialog')
    expect(confirm).toHaveTextContent('"Design review" on Wednesday, December 9, 13:00–14:00')

    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    await waitForElementToBeRemoved(() => screen.queryByText('Design review'))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(db.findById('a')).toBeUndefined()
  })

  it('does not allow retrying once the booking has started', async () => {
    server.use(
      http.delete(
        `${BOOKINGS_URL}/:id`,
        () => HttpResponse.json({ code: 'BOOKING_LOCKED', message: 'Locked' }, { status: 403 }),
        { once: true },
      ),
    )
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')

    await user.click(screen.getByRole('button', { name: 'Delete Design review' }))
    const confirm = screen.getByRole('alertdialog')
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    expect(await within(confirm).findByRole('alert')).toHaveTextContent(
      'This booking has already started',
    )
    expect(within(confirm).getByRole('button', { name: 'Delete' })).toBeDisabled()
    expect(within(confirm).getByRole('button', { name: 'Cancel' })).toBeEnabled()
  })

  it('keeps the booking when cancelled', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByText('Design review')

    await user.click(screen.getByRole('button', { name: 'Delete Design review' }))
    await user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }),
    )

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.getByText('Design review')).toBeInTheDocument()
    expect(db.findById('a')).toBeDefined()
  })
})
