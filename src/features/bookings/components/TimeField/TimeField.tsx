import { Combobox, type ComboboxOption } from '@/shared/ui/Combobox/Combobox'
import { type ComponentProps } from 'react'
import { matchesTimeQuery, normalizeTimeInput } from '../../lib/timeOptions'

const TIME_INPUT_LIMIT = 5

type TimeFieldProps = Omit<
  ComponentProps<typeof Combobox>,
  'normalize' | 'filter' | 'emptyMessage' | 'noResultsMessage' | 'formatDraft'
> & {
  options: readonly ComboboxOption[]
}

// Digits and a single colon, capped at 5 characters.
function restrictTimeInput(value: string): string {
  let seenColon = false
  let result = ''

  for (const char of value) {
    if (result.length === TIME_INPUT_LIMIT) break
    if (char >= '0' && char <= '9') result += char
    else if (char === ':' && !seenColon) {
      seenColon = true
      result += char
    }
  }

  return result
}

export function TimeField({ options, placeholder = 'HH:mm', ...props }: TimeFieldProps) {
  return (
    <Combobox
      options={options}
      normalize={normalizeTimeInput}
      filter={(option, query) => matchesTimeQuery(option.value, query)}
      emptyMessage="No times available"
      noResultsMessage="No matching times"
      placeholder={placeholder}
      autoComplete="off"
      spellCheck={false}
      {...props}
      formatDraft={restrictTimeInput}
    />
  )
}
