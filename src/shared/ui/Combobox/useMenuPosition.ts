import { useLayoutEffect, useState, type CSSProperties } from 'react'

const MENU_MAX_HEIGHT = 240
const MENU_GAP = 4

export function useMenuPosition(isOpen: boolean, anchor: HTMLElement | null): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>({})

  useLayoutEffect(() => {
    if (!isOpen || !anchor) return

    const update = () => {
      const rect = anchor.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom - MENU_GAP
      const spaceAbove = rect.top - MENU_GAP
      const openAbove = spaceBelow < 160 && spaceAbove > spaceBelow
      // A transformed dialog is the containing block for fixed children, so offsets are
      // relative to it. Outside a dialog they are viewport coordinates.
      const origin = anchor
        .closest('[role="dialog"], [role="alertdialog"]')
        ?.getBoundingClientRect()

      setStyle({
        position: 'fixed',
        left: origin ? rect.left - origin.left : rect.left,
        width: rect.width,
        maxHeight: Math.max(120, Math.min(MENU_MAX_HEIGHT, openAbove ? spaceAbove : spaceBelow)),
        zIndex: 'var(--z-popover)',
        ...(openAbove
          ? { bottom: (origin ? origin.bottom : window.innerHeight) - rect.top + MENU_GAP }
          : { top: (origin ? rect.bottom - origin.top : rect.bottom) + MENU_GAP }),
      })
    }

    const onScroll = (event: Event) => {
      // Scrolling the menu itself does not move the field. Repositioning on that event
      // re-renders the list on every tick and makes the scroll correction fight the user.
      if (event.target instanceof Element && event.target.closest('[role="listbox"]')) return
      update()
    }

    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [isOpen, anchor])

  return style
}
