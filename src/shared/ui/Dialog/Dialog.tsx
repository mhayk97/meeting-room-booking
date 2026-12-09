import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from '../IconButton/IconButton'
import styles from './Dialog.module.css'
import { useRestoreFocus } from './useRestoreFocus'

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  /** While true (e.g. a form is submitting) the dialog cannot be dismissed. */
  isBusy?: boolean
  children: ReactNode
}

/**
 * Modal dialog. Radix handles focus trapping, Escape, focus return and ARIA labelling.
 * Clicking outside does not close it, so an accidental click cannot discard form input.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  isBusy = false,
  children,
}: DialogProps) {
  const restoreFocus = useRestoreFocus()
  const handleOpenChange = (nextOpen: boolean) => {
    if (!isBusy) onOpenChange(nextOpen)
  }

  return (
    <RadixDialog.Root open={open} onOpenChange={handleOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.overlay} />
        <RadixDialog.Content
          className={styles.content}
          {...restoreFocus}
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            // An open popup (combobox, …) handles the first Escape itself.
            const target = event.target
            if (target instanceof Element && target.closest('[data-popup-open]')) {
              event.preventDefault()
            }
          }}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className={styles.body}>
            <header className={styles.header}>
              <RadixDialog.Title className={styles.title}>{title}</RadixDialog.Title>
              <RadixDialog.Close asChild>
                <IconButton icon={X} label="Close" size="sm" disabled={isBusy} />
              </RadixDialog.Close>
            </header>
            {description && (
              <RadixDialog.Description className={styles.description}>
                {description}
              </RadixDialog.Description>
            )}
            {children}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

/** Right-aligned action row; buttons stretch and stack (primary on top) on narrow screens. */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>
}
