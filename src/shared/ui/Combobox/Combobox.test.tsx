import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from '../Dialog/Dialog'
import { Combobox, type ComboboxOption } from './Combobox'

const options: ComboboxOption[] = [
  { value: '09:00', label: '09:00' },
  { value: '09:30', label: '09:30' },
  { value: '10:00', label: '10:00 (unavailable)' },
  { value: '10:30', label: '10:30' },
]

function ControlledCombobox({
  onChange,
  onDraftChange,
  initial = '10:00',
  normalize = (text: string) => text.trim(),
  formatDraft,
  filter,
}: {
  onChange?: (value: string) => void
  onDraftChange?: (value: string) => void
  initial?: string
  normalize?: (text: string) => string
  formatDraft?: (value: string) => string
  filter?: (option: ComboboxOption, query: string) => boolean
}) {
  const [value, setValue] = useState(initial)
  return (
    <Combobox
      aria-label="Start"
      options={options}
      value={value}
      normalize={normalize}
      formatDraft={formatDraft}
      filter={filter}
      onDraftChange={onDraftChange}
      onChange={(event) => {
        setValue(event.target.value)
        onChange?.(event.target.value)
      }}
    />
  )
}

describe('Combobox', () => {
  it('opens the suggestions on click and highlights the current value', async () => {
    const user = userEvent.setup()
    render(<ControlledCombobox />)

    await user.click(screen.getByRole('combobox', { name: 'Start' }))

    expect(screen.getByRole('listbox')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: '10:00 (unavailable)' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  it('selects a suggestion with the mouse and commits its value, not its label', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ControlledCombobox onChange={onChange} />)

    await user.click(screen.getByRole('combobox', { name: 'Start' }))
    await user.click(screen.getByRole('option', { name: '09:30' }))

    expect(onChange).toHaveBeenCalledWith('09:30')
    expect(screen.getByRole('combobox', { name: 'Start' })).toHaveValue('09:30')
  })

  it('selects a suggestion with the keyboard', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ControlledCombobox onChange={onChange} />)
    await user.click(screen.getByRole('combobox', { name: 'Start' }))

    await user.keyboard('{ArrowDown}{Enter}')

    expect(onChange).toHaveBeenCalledWith('10:30')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('commits typed text on blur and normalizes it', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledCombobox onChange={onChange} normalize={(text) => text.trim().toUpperCase()} />,
    )

    const input = screen.getByRole('combobox', { name: 'Start' })
    await user.clear(input)
    await user.type(input, '  10:03')
    await user.tab()

    expect(onChange).toHaveBeenCalledWith('10:03')
    expect(input).toHaveValue('10:03')
  })

  it('rewrites the draft and reports it only when the text changes', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onDraftChange = vi.fn()
    render(
      <ControlledCombobox
        initial=""
        onChange={onChange}
        onDraftChange={onDraftChange}
        formatDraft={(value) => value.replace(/\D/g, '').slice(0, 2)}
      />,
    )

    const input = screen.getByRole('combobox', { name: 'Start' })
    await user.type(input, '1a2')

    expect(input).toHaveValue('12')
    expect(onDraftChange).toHaveBeenCalledTimes(2)
    expect(onDraftChange).toHaveBeenNthCalledWith(1, '1')
    expect(onDraftChange).toHaveBeenNthCalledWith(2, '12')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps typed text that matches no suggestion', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <ControlledCombobox
        onChange={onChange}
        filter={(option, query) => option.value.startsWith(query)}
      />,
    )

    const input = screen.getByRole('combobox', { name: 'Start' })
    await user.clear(input)
    await user.type(input, '11:11')

    expect(screen.getByText('No matches')).toBeInTheDocument()

    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith('11:11')
  })

  it('does not report a change when the text is unchanged', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ControlledCombobox onChange={onChange} />)

    await user.click(screen.getByRole('combobox', { name: 'Start' }))
    await user.tab()

    expect(onChange).not.toHaveBeenCalled()
  })

  it('scrolls the highlighted option into view, and not when the pointer moves it', async () => {
    const user = userEvent.setup()
    const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this.getAttribute('role') === 'listbox') return new DOMRect(0, 100, 200, 80)
      if (this.getAttribute('aria-selected') === 'true') return new DOMRect(0, 200, 200, 32)
      return new DOMRect(0, 0, 200, 40)
    })

    try {
      render(<ControlledCombobox />)
      await user.click(screen.getByRole('combobox', { name: 'Start' }))

      const menu = screen.getByRole('listbox')
      expect(menu.scrollTop).toBe(52)

      menu.scrollTop = 0
      await user.hover(screen.getByRole('option', { name: '09:30' }))

      expect(menu.scrollTop).toBe(0)
    } finally {
      rects.mockRestore()
    }
  })

  it('lets Escape close the menu before the dialog', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Dialog open onOpenChange={onOpenChange} title="New booking">
        <ControlledCombobox />
      </Dialog>,
    )
    await user.click(screen.getByRole('combobox', { name: 'Start' }))

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
