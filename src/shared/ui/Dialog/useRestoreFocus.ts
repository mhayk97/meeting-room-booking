import { useRef } from 'react'

/**
 * Radix returns focus only to its own `Trigger`. Controlled dialogs are opened from
 * arbitrary buttons, so remember whatever was focused on open and restore it on close.
 */
export function useRestoreFocus() {
  const previousFocusRef = useRef<HTMLElement | null>(null)

  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement
      previousFocusRef.current = active instanceof HTMLElement ? active : null
    },
    onCloseAutoFocus: (event: Event) => {
      const previous = previousFocusRef.current
      if (previous?.isConnected) {
        event.preventDefault()
        previous.focus()
      }
    },
  }
}
