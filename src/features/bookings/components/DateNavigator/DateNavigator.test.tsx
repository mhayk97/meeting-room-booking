import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DateNavigator } from './DateNavigator'

const renderNavigator = (date = '2026-12-09') => {
  const onDateChange = vi.fn()
  render(<DateNavigator date={date} today="2026-12-09" onDateChange={onDateChange} />)
  return onDateChange
}

describe('DateNavigator', () => {
  it('shows the selected date with a relative label', () => {
    renderNavigator('2026-12-10')

    expect(screen.getByText('Thursday, December 10')).toBeInTheDocument()
    expect(screen.getByText('Tomorrow')).toBeInTheDocument()
  })

  it('steps to the previous and next day, across month boundaries', async () => {
    const onDateChange = renderNavigator('2026-12-31')

    await userEvent.click(screen.getByRole('button', { name: 'Next day' }))
    await userEvent.click(screen.getByRole('button', { name: 'Previous day' }))

    expect(onDateChange.mock.calls).toEqual([['2027-01-01'], ['2026-12-30']])
  })

  it('jumps back to today and moves focus to the date input', async () => {
    const onDateChange = renderNavigator('2026-12-20')
    const todayButton = screen.getByRole('button', { name: 'Today' })
    expect(todayButton).not.toHaveAttribute('inert')

    await userEvent.click(todayButton)

    expect(onDateChange).toHaveBeenCalledWith('2026-12-09')
    expect(screen.getByLabelText('Choose date')).toHaveFocus()
  })

  it('hides the Today button on today without removing it from the layout', () => {
    renderNavigator('2026-12-09')

    expect(screen.getByRole('button', { name: 'Today', hidden: true })).toHaveAttribute('inert')
  })

  it('jumps to a date picked in the date input and ignores incomplete values', () => {
    const onDateChange = renderNavigator()
    const input = screen.getByLabelText('Choose date')

    fireEvent.change(input, { target: { value: '2027-02-14' } })
    fireEvent.change(input, { target: { value: '' } })

    expect(onDateChange.mock.calls).toEqual([['2027-02-14']])
  })

  it('is fully operable with the keyboard', async () => {
    const onDateChange = renderNavigator()

    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Previous day' })).toHaveFocus()
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')

    expect(onDateChange).toHaveBeenCalledWith('2026-12-10')
  })
})
