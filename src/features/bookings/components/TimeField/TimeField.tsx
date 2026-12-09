import { Combobox, type ComboboxOption } from '@/shared/ui/Combobox/Combobox'
import type { ComponentProps } from 'react'
import { matchesTimeQuery, normalizeTimeInput } from '../../lib/timeOptions'

type TimeFieldProps = Omit<
  ComponentProps<typeof Combobox>,
  'normalize' | 'filter' | 'emptyMessage' | 'noResultsMessage'
> & {
  options: readonly ComboboxOption[]
}

/** Time entry: type an exact minute or pick a 5-minute suggestion. */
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
    />
  )
}
