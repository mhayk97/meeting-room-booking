import { DismissableLayerBranch } from '@radix-ui/react-dismissable-layer'
import { ChevronDown } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '@/shared/lib/cx'
import controls from '../controls.module.css'
import styles from './Combobox.module.css'
import { useComboboxInput, type ComboboxOption } from './useComboboxInput'
import { useMenuPosition } from './useMenuPosition'
import { useMenuScroll } from './useMenuScroll'

export type { ComboboxOption }

type ComboboxProps = Omit<ComponentProps<'input'>, 'children' | 'value' | 'defaultValue'> & {
  options: readonly ComboboxOption[]
  /** Committed value. Typing stays local until the user picks a suggestion, confirms or leaves the field. */
  value?: string
  normalize?: (text: string) => string
  /** Narrows the suggestions while typing. Typed text can still be committed when nothing matches. */
  filter?: (option: ComboboxOption, query: string) => boolean
  /** Rewrites text as it is typed. Selection and committed values are not rewritten. */
  formatDraft?: (value: string) => string
  /** The draft after formatDraft, and only when that text changed. */
  onDraftChange?: (value: string) => void
  emptyMessage?: string
  noResultsMessage?: string
  suggestionName?: string
}

export function Combobox({
  options,
  value = '',
  normalize = (text) => text,
  filter,
  formatDraft,
  onDraftChange,
  emptyMessage = 'Nothing to choose',
  noResultsMessage = 'No matches',
  suggestionName = 'suggestions',
  disabled,
  ...field
}: ComboboxProps) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const input = useComboboxInput({
    options,
    value,
    normalize,
    filter,
    formatDraft,
    onDraftChange,
    ...field,
  })
  const menuStyle = useMenuPosition(input.isOpen, anchor)
  const menuMaxHeight = typeof menuStyle.maxHeight === 'number' ? menuStyle.maxHeight : null
  useMenuScroll({
    isOpen: input.isOpen,
    highlightedIndex: input.highlightedIndex,
    menuMaxHeight,
    inputRef: input.inputRef,
    pointerMoved: input.pointerMoved,
  })
  // Inside a dialog the page is hidden from assistive tech, so the menu lives in that
  // dialog. The branch keeps choosing an item from counting as a click outside.
  const portal = anchor?.closest('[role="dialog"], [role="alertdialog"]') ?? document.body

  return (
    <div
      className={styles.root}
      ref={setAnchor}
      {...(input.isOpen ? { 'data-popup-open': '' } : {})}
    >
      <input
        className={cx(controls.control, styles.input)}
        disabled={disabled}
        {...input.inputProps}
      />
      <button
        type="button"
        className={styles.toggle}
        {...input.getToggleButtonProps({
          disabled,
          'aria-label': `${input.isOpen ? 'Hide' : 'Show'} ${suggestionName}`,
        })}
        onMouseDown={input.onToggleMouseDown}
      >
        <ChevronDown size={16} aria-hidden className={cx(input.isOpen && styles.chevronOpen)} />
      </button>
      {createPortal(
        <DismissableLayerBranch className={styles.layer}>
          <ul
            {...input.getMenuProps({
              className: styles.menu,
              style: { ...menuStyle, pointerEvents: 'auto' },
            })}
            hidden={!input.isOpen}
          >
            {input.isOpen && input.visibleOptions.length === 0 && (
              <li className={styles.empty}>
                {options.length === 0 ? emptyMessage : noResultsMessage}
              </li>
            )}
            {input.isOpen &&
              input.visibleOptions.map((option, index) => (
                <li
                  key={option.value}
                  className={styles.option}
                  {...(option.value === value ? { 'data-current': '' } : {})}
                  {...input.getItemProps({
                    item: option,
                    index,
                    onClick: () => input.commit(option.value),
                  })}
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
