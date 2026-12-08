import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { Dialog } from './Dialog'

function DialogExample() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open</Button>
      <Dialog open={open} onOpenChange={setOpen} title="New booking" description="Pick a time">
        <input aria-label="Title" />
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('is labelled by its title and description and moves focus inside', async () => {
    render(<DialogExample />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))

    const dialog = screen.getByRole('dialog', { name: 'New booking' })
    expect(dialog).toHaveAccessibleDescription('Pick a time')
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('closes with Escape and returns focus to the trigger', async () => {
    render(<DialogExample />)
    const trigger = screen.getByRole('button', { name: 'Open' })
    await userEvent.click(trigger)

    await userEvent.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('closes with the close button', async () => {
    render(<DialogExample />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('cannot be dismissed while busy', async () => {
    const onOpenChange = vi.fn()
    render(
      <Dialog open onOpenChange={onOpenChange} title="New booking" isBusy>
        <input aria-label="Title" />
      </Dialog>,
    )

    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('keeps focus inside while tabbing', async () => {
    render(<DialogExample />)
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    const dialog = screen.getByRole('dialog')

    for (let i = 0; i < 4; i += 1) {
      await userEvent.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
  })
})
