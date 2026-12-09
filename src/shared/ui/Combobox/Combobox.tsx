import { DismissableLayerBranch } from '@radix-ui/react-dismissable-layer'
import { useCombobox } from 'downshift'
import { ChevronDown } from 'lucide-react'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
} from 'react'
import { createPortal } from 'react-dom'
import { cx } from '@/shared/lib/cx'
import controls from '../controls.module.css'
import styles from './Combobox.module.css'

export type ComboboxOption = { value: string; label: string }

const MENU_MAX_HEIGHT = 240
const MENU_GAP = 4

type ComboboxProps = Omit<ComponentProps<'input'>, 'children' | 'value' | 'defaultValue'> & {
  options: readonly ComboboxOption[]
  /** Committed value. Typing stays local until the user picks a suggestion, confirms or leaves the field. */
  value?: string
  /** Applied when typed text is committed, e.g. trimming surrounding spaces. */
  normalize?: (text: string) => string
  /** Narrows the suggestions while typing. Typed text can still be committed when nothing matches. */
  filter?: (option: ComboboxOption, query: string) => boolean
  emptyMessage?: string
  noResultsMessage?: string
  /** Used in the toggle button name: "Show start times". */
  suggestionName?: string
}

function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === 'function') ref(node)
  else if (ref) ref.current = node
}

function commitEvent(value: string, name: string | undefined): ChangeEvent<HTMLInputElement> {
  return { target: { value, name }, type: 'change' } as ChangeEvent<HTMLInputElement>
}

/** Keeps the menu in view: below the field, or above it when there is more room there. */
function useMenuPosition(isOpen: boolean, anchor: HTMLElement | null): CSSProperties {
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
      // re-renders the list on every tick and makes the scroll correction below fight the user.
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

/**
 * Editable input with a suggestion menu (WAI-ARIA combobox).
 * The menu is portaled so a scrollable dialog cannot clip it.
 */
export function Combobox({
  options,
  value = '',
  normalize = (text) => text,
  filter,
  emptyMessage = 'Nothing to choose',
  noResultsMessage = 'No matches',
  suggestionName = 'suggestions',
  onChange,
  onBlur,
  onKeyDown,
  id,
  name,
  disabled,
  ref,
  ...rest
}: ComboboxProps) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [query, setQuery] = useState(value)
  // Downshift scrolls on its own when the highlight changes, but that runs before this menu
  // has a max height, so nothing is clipped yet and the selected time stays out of view.
  // This component scrolls once the height is known. Mouse movement must not scroll: while
  // the user wheels the list, the pointer crosses items, the highlight follows, and scrolling
  // back to it yanks the list upward.
  const pointerMoved = useRef(false)

  const trimmedQuery = query.trim()
  const visibleOptions =
    !filter || trimmedQuery === '' || trimmedQuery === value
      ? options
      : options.filter((option) => filter(option, trimmedQuery))
  const selectedItem = options.find((option) => option.value === value) ?? null

  const {
    isOpen,
    highlightedIndex,
    inputValue,
    getInputProps,
    getMenuProps,
    getItemProps,
    getToggleButtonProps,
    setInputValue,
  } = useCombobox({
    items: [...visibleOptions],
    selectedItem,
    initialInputValue: value,
    inputId: id,
    itemToString: (item) => (item ? item.value : ''),
    itemToKey: (item) => (item ? item.value : ''),
    // Scrolling is handled below, after the menu height is known.
    scrollIntoView: () => {},
    onInputValueChange: ({ inputValue: next }) => setQuery(next ?? ''),
    stateReducer: (state, { type, changes }) => {
      pointerMoved.current =
        type === useCombobox.stateChangeTypes.ItemMouseMove ||
        type === useCombobox.stateChangeTypes.MenuMouseLeave
      // Escape while closed belongs to the surrounding dialog; keep the text.
      if (type === useCombobox.stateChangeTypes.InputKeyDownEscape && !state.isOpen) {
        return { ...changes, inputValue: state.inputValue, selectedItem: state.selectedItem }
      }
      return changes
    },
  })

  const commit = (text: string) => {
    const next = normalize(text)
    setInputValue(next)
    if (next !== value) onChange?.(commitEvent(next, name))
  }

  const confirmHighlightedOrTyped = () => {
    const highlighted = isOpen ? visibleOptions[highlightedIndex] : undefined
    commit(highlighted ? highlighted.value : inputValue)
  }

  // The form can change the value while this field is untouched, e.g. the end time follows the start.
  const skipSync = useRef(true)
  useEffect(() => {
    if (skipSync.current) {
      skipSync.current = false
      return
    }
    setInputValue(value)
  }, [value, setInputValue])

  const menuStyle = useMenuPosition(isOpen, anchor)
  const menuMaxHeight = typeof menuStyle.maxHeight === 'number' ? menuStyle.maxHeight : null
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
  }, [isOpen, highlightedIndex, menuMaxHeight])
  // Inside a dialog the page is hidden from assistive tech, so the menu has to live in the
  // dialog's own portal. The branch keeps choosing an item from counting as a click outside.
  const portal = anchor?.closest('[role="dialog"], [role="alertdialog"]') ?? document.body

  const inputProps = getInputProps({
    ...rest,
    name,
    ...(id ? { id } : {}),
    'aria-labelledby': undefined,
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event)
      if (event.key === 'Enter' && isOpen) confirmHighlightedOrTyped()
    },
    onBlur: (event) => {
      confirmHighlightedOrTyped()
      onBlur?.(event)
    },
  })

  return (
    <div className={styles.root} ref={setAnchor} {...(isOpen ? { 'data-popup-open': '' } : {})}>
      <input
        className={cx(controls.control, styles.input)}
        disabled={disabled}
        {...inputProps}
        ref={(node) => {
          inputRef.current = node
          assignRef(ref, node)
          assignRef(inputProps.ref, node)
        }}
      />
      <button
        type="button"
        className={styles.toggle}
        {...getToggleButtonProps({
          disabled,
          'aria-label': `${isOpen ? 'Hide' : 'Show'} ${suggestionName}`,
        })}
        onMouseDown={(event) => {
          event.preventDefault()
          inputRef.current?.focus()
        }}
      >
        <ChevronDown size={16} aria-hidden className={cx(isOpen && styles.chevronOpen)} />
      </button>
      {createPortal(
        <DismissableLayerBranch className={styles.layer}>
          <ul
            {...getMenuProps({
              className: styles.menu,
              style: { ...menuStyle, pointerEvents: 'auto' },
            })}
            hidden={!isOpen}
          >
            {isOpen && visibleOptions.length === 0 && (
              <li className={styles.empty}>
                {options.length === 0 ? emptyMessage : noResultsMessage}
              </li>
            )}
            {isOpen &&
              visibleOptions.map((option, index) => (
                <li
                  key={option.value}
                  className={styles.option}
                  {...(option.value === value ? { 'data-current': '' } : {})}
                  {...getItemProps({ item: option, index, onClick: () => commit(option.value) })}
                >
                  {option.label}
                </li>
              ))}
          </ul>
        </DismissableLayerBranch>,
        portal,
      )}
    </div>
  )
}
