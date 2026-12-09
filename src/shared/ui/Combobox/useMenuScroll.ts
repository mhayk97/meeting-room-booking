import { useLayoutEffect, useRef, type RefObject } from 'react'

type MenuScrollOptions = {
  isOpen: boolean
  highlightedIndex: number
  menuMaxHeight: number | null
  inputRef: RefObject<HTMLInputElement | null>
  pointerMoved: RefObject<boolean>
}

/**
 * Scrolls the highlighted item into view once the menu has a height.
 * Pointer movement must not scroll: while the user wheels the list, the pointer crosses
 * items, the highlight follows, and scrolling back to it jumps the list upward.
 */
export function useMenuScroll({
  isOpen,
  highlightedIndex,
  menuMaxHeight,
  inputRef,
  pointerMoved,
}: MenuScrollOptions) {
  const scrolled = useRef<{ index: number; maxHeight: number } | null>(null)

  useLayoutEffect(() => {
    if (!isOpen) {
      scrolled.current = null
      return
    }
    if (menuMaxHeight === null || highlightedIndex < 0 || pointerMoved.current) return
    if (
      scrolled.current?.index === highlightedIndex &&
      scrolled.current.maxHeight === menuMaxHeight
    ) {
      return
    }

    const menuId = inputRef.current?.getAttribute('aria-controls')
    const menu = menuId ? document.getElementById(menuId) : null
    const item = menu?.querySelector('[aria-selected="true"]')
    if (!menu || !item) return

    const menuRect = menu.getBoundingClientRect()
    const itemRect = item.getBoundingClientRect()
    if (itemRect.top < menuRect.top) menu.scrollTop -= menuRect.top - itemRect.top
    else if (itemRect.bottom > menuRect.bottom) menu.scrollTop += itemRect.bottom - menuRect.bottom
    scrolled.current = { index: highlightedIndex, maxHeight: menuMaxHeight }
  }, [isOpen, highlightedIndex, menuMaxHeight, inputRef, pointerMoved])
}
