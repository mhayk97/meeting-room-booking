import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Select } from '../Select/Select'
import { TextInput } from '../TextInput/TextInput'
import { FormField } from './FormField'

describe('FormField', () => {
  it('connects the label to the control', () => {
    render(<FormField label="Title">{(control) => <TextInput {...control} />}</FormField>)

    const input = screen.getByRole('textbox', { name: 'Title' })
    expect(input).toHaveAttribute('aria-invalid', 'false')
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  it('describes the control with the hint and the error and marks it invalid', () => {
    render(
      <FormField label="Start" hint="Working hours 09:00–18:00" error="Start must be before end">
        {(control) => (
          <Select {...control}>
            <option>09:00</option>
          </Select>
        )}
      </FormField>,
    )

    const select = screen.getByRole('combobox', { name: 'Start' })
    expect(select).toHaveAttribute('aria-invalid', 'true')
    expect(select).toHaveAccessibleDescription('Working hours 09:00–18:00 Start must be before end')
  })
})
