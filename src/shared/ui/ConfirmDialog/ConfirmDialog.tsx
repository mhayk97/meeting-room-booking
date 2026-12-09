import * as AlertDialog from '@radix-ui/react-alert-dialog'
import type { ReactNode } from 'react'
import { Button } from '../Button/Button'
import { DialogActions } from '../Dialog/Dialog'
import dialogStyles from '../Dialog/Dialog.module.css'
import { useRestoreFocus } from '../Dialog/useRestoreFocus'

type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  /** While true the dialog cannot be dismissed and the confirm button shows a spinner. */
  isConfirming?: boolean
  /** E.g. when confirming again cannot succeed; the dialog can still be dismissed. */
  isConfirmDisabled?: boolean
  tone?: 'danger' | 'primary'
  /** Extra content above the actions, e.g. an error alert. */
  children?: ReactNode
}

/** Confirmation for important actions. Initial focus lands on Cancel, the safe choice. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  isConfirming = false,
  isConfirmDisabled = false,
  tone = 'danger',
  children,
}: ConfirmDialogProps) {
  const restoreFocus = useRestoreFocus()
  const handleOpenChange = (nextOpen: boolean) => {
    if (!isConfirming) onOpenChange(nextOpen)
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={handleOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={dialogStyles.overlay} />
        <AlertDialog.Content className={dialogStyles.content} {...restoreFocus}>
          <AlertDialog.Title className={dialogStyles.title}>{title}</AlertDialog.Title>
          <AlertDialog.Description className={dialogStyles.description}>
            {description}
          </AlertDialog.Description>
          {children}
          <DialogActions>
            <AlertDialog.Cancel asChild>
              <Button disabled={isConfirming}>{cancelLabel}</Button>
            </AlertDialog.Cancel>
            <Button
              variant={tone === 'danger' ? 'danger' : 'primary'}
              isLoading={isConfirming}
              disabled={isConfirmDisabled}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </DialogActions>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
