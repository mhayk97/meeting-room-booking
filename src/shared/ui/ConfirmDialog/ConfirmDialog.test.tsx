import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import dialogStyles from '../Dialog/Dialog.module.css'
import { ConfirmDialog } from './ConfirmDialog'

const renderDialog = (props: { isConfirming?: boolean; isConfirmDisabled?: boolean } = {}) => {
  const onConfirm = vi.fn()
  const onOpenChange = vi.fn()
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Delete booking?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={onConfirm}
      {...props}
    />,
  )
  return { onConfirm, onOpenChange }
}

describe('ConfirmDialog', () => {
  it('is an alert dialog with initial focus on Cancel', () => {
    renderDialog()

    const dialog = screen.getByRole('alertdialog', { name: 'Delete booking?' })
    const bodyClass = dialogStyles.body
    if (!bodyClass) throw new Error('Dialog body class is missing')

    expect(dialog).toHaveAccessibleDescription('This cannot be undone.')
    expect(screen.getByRole('heading', { name: 'Delete booking?' }).parentElement).toHaveClass(
      bodyClass,
    )
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('confirms without closing by itself', async () => {
    const { onConfirm, onOpenChange } = renderDialog()

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))

    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('closes on Cancel and Escape', async () => {
    const { onOpenChange } = renderDialog()

    await userEvent.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledTimes(2)
  })

  it('returns focus to the element that opened it', async () => {
    function Example() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <Button onClick={() => setOpen(true)}>Delete…</Button>
          <ConfirmDialog
            open={open}
            onOpenChange={setOpen}
            title="Delete booking?"
            description="This cannot be undone."
            confirmLabel="Delete"
            onConfirm={() => setOpen(false)}
          />
        </>
      )
    }
    render(<Example />)
    const trigger = screen.getByRole('button', { name: 'Delete…' })

    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')

    expect(trigger).toHaveFocus()
  })

  it('cannot be dismissed while confirming', async () => {
    const { onOpenChange } = renderDialog({ isConfirming: true })

    await userEvent.keyboard('{Escape}')

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('aria-busy', 'true')
  })

  it('can disable confirming while still allowing to dismiss', async () => {
    const { onOpenChange } = renderDialog({ isConfirmDisabled: true })

    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
