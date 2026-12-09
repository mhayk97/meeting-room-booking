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
  /** While true the dialog cannot be dismissed, for example while a form is submitting. */
  isBusy?: boolean
  children: ReactNode
}

/** Clicking outside does not close the dialog, so a stray click cannot discard what was typed. */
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

export function DialogActions({ children }: { children: ReactNode }) {
  return <div className={styles.actions}>{children}</div>
}
