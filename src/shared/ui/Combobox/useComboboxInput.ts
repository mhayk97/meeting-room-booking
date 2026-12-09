import { useCombobox } from 'downshift'
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type InputEvent,
  type KeyboardEvent,
  type MouseEvent,
  type Ref,
} from 'react'

export type ComboboxOption = { value: string; label: string }

type UseComboboxInputOptions = Omit<
  ComponentProps<'input'>,
  'children' | 'value' | 'defaultValue' | 'disabled'
> & {
  options: readonly ComboboxOption[]
  value: string
  normalize: (text: string) => string
  filter?: (option: ComboboxOption, query: string) => boolean
  /** Rewrites text as it is typed. Selection and committed values are not rewritten. */
  formatDraft?: (value: string) => string
  /** The draft after formatDraft, and only when that text changed. */
  onDraftChange?: (value: string) => void
}

function assignRef<T>(ref: Ref<T> | undefined, node: T | null) {
  if (typeof ref === 'function') ref(node)
  else if (ref) ref.current = node
}

// react-hook-form reads the input's DOM value when target.type is set, so this event
// carries the committed text only. It also has to include name, or the field is skipped.
function commitEvent(value: string, name: string | undefined): ChangeEvent<HTMLInputElement> {
  return { target: { value, name }, type: 'change' } as ChangeEvent<HTMLInputElement>
}

export function useComboboxInput({
  options,
  value,
  normalize,
  filter,
  formatDraft,
  onDraftChange,
  onChange,
  onBlur,
  onInput,
  onKeyDown,
  id,
  name,
  ref,
  ...rest
}: UseComboboxInputOptions) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const pointerMoved = useRef(false)
  const [query, setQuery] = useState(value)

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
    // Scrolling happens in useMenuScroll, after the menu height is known.
    scrollIntoView: () => {},
    onInputValueChange: ({ inputValue: next }) => setQuery(next ?? ''),
    stateReducer: (state, { type, changes }) => {
      pointerMoved.current =
        type === useCombobox.stateChangeTypes.ItemMouseMove ||
        type === useCombobox.stateChangeTypes.MenuMouseLeave
      // Escape while the menu is closed belongs to the surrounding dialog.
      if (type === useCombobox.stateChangeTypes.InputKeyDownEscape && !state.isOpen) {
        return { ...changes, inputValue: state.inputValue, selectedItem: state.selectedItem }
      }
      // Only keystrokes are filtered. A chosen suggestion or a value set by the form stays as given.
      if (type === useCombobox.stateChangeTypes.InputChange && formatDraft) {
        return { ...changes, inputValue: formatDraft(changes.inputValue ?? '') }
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

  // The form can change the value while the field is untouched, e.g. the end follows the start.
  const skipSync = useRef(true)
  useEffect(() => {
    if (skipSync.current) {
      skipSync.current = false
      return
    }
    setInputValue(value)
  }, [value, setInputValue])

  const downshiftInputProps = getInputProps({
    ...rest,
    name,
    ...(id ? { id } : {}),
    'aria-labelledby': undefined,
    onInput: (event: InputEvent<HTMLInputElement>) => {
      const next = formatDraft ? formatDraft(event.currentTarget.value) : event.currentTarget.value
      if (next !== inputValue) onDraftChange?.(next)
      onInput?.(event)
    },
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event)
      if (event.key === 'Enter' && isOpen) confirmHighlightedOrTyped()
    },
    onBlur: (event) => {
      confirmHighlightedOrTyped()
      onBlur?.(event)
    },
  })

  const onToggleMouseDown = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    inputRef.current?.focus()
  }

  return {
    isOpen,
    highlightedIndex,
    visibleOptions,
    pointerMoved,
    inputRef,
    commit,
    getMenuProps,
    getItemProps,
    getToggleButtonProps,
    onToggleMouseDown,
    inputProps: {
      ...downshiftInputProps,
      ref: (node: HTMLInputElement | null) => {
        inputRef.current = node
        assignRef(ref, node)
        assignRef(downshiftInputProps.ref, node)
      },
    },
  }
}
