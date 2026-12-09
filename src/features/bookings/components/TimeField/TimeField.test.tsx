import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { TimeField } from './TimeField'

const options = [
  { value: '10:00', label: '10:00' },
  { value: '10:30', label: '10:30' },
  { value: '11:00', label: '11:00' },
]

function ControlledTimeField({ initial = '10:00' }: { initial?: string }) {
  const [value, setValue] = useState(initial)
  return (
    <TimeField
      aria-label="Start"
      options={options}
      value={value}
      onChange={(event) => setValue(event.target.value)}
    />
  )
}

describe('TimeField', () => {
  it('ignores letters, a second colon and anything past 5 characters', async () => {
    const user = userEvent.setup()
    render(<ControlledTimeField initial="" />)
    const input = screen.getByRole('combobox', { name: 'Start' })

    await user.type(input, '14a::305')

    expect(input).toHaveValue('14:30')
  })

  it('keeps the digits and colon from pasted text', async () => {
    const user = userEvent.setup()
    render(<ControlledTimeField initial="" />)
    const input = screen.getByRole('combobox', { name: 'Start' })

    await user.click(input)
    await user.paste(' 14:30pm ')

    expect(input).toHaveValue('14:30')
  })

  it('still deletes, moves the caret and picks a suggestion from the keyboard', async () => {
    const user = userEvent.setup()
    render(<ControlledTimeField />)
    const input = screen.getByRole('combobox', { name: 'Start' })

    await user.click(input)
    await user.keyboard('{ArrowDown}{Enter}')

    expect(input).toHaveValue('10:30')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()

    await user.type(input, '{Backspace}')
    expect(input).toHaveValue('10:3')
  })
})
