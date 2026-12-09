import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef } from 'react'
import { cx } from '@/shared/lib/cx'
import { Button } from '@/shared/ui/Button/Button'
import { IconButton } from '@/shared/ui/IconButton/IconButton'
import { TextInput } from '@/shared/ui/TextInput/TextInput'
import { addDays, isValidDate } from '../../domain/time'
import { formatDayLabel, getRelativeDayLabel } from '../../lib/format'
import styles from './DateNavigator.module.css'

type DateNavigatorProps = {
  date: string
  today: string
  onDateChange: (date: string) => void
}

export function DateNavigator({ date, today, onDateChange }: DateNavigatorProps) {
  const relativeLabel = getRelativeDayLabel(date, today)
  const isToday = date === today
  const dateInputRef = useRef<HTMLInputElement>(null)

  return (
    <nav className={styles.navigator} aria-label="Date">
      <div className={styles.stepper}>
        <IconButton
          icon={ChevronLeft}
          label="Previous day"
          variant="secondary"
          onClick={() => onDateChange(addDays(date, -1))}
        />
        <p className={styles.label} aria-live="polite">
          <span>{formatDayLabel(date)}</span>
          {relativeLabel && <span className={styles.badge}>{relativeLabel}</span>}
        </p>
        <IconButton
          icon={ChevronRight}
          label="Next day"
          variant="secondary"
          onClick={() => onDateChange(addDays(date, 1))}
        />
      </div>

      <div className={styles.jump}>
        {/* Hidden rather than removed on today, so the date input keeps its position */}
        <Button
          className={cx(isToday && styles.hidden)}
          inert={isToday}
          onClick={() => {
            // The button hides once today is selected; keep keyboard focus nearby
            dateInputRef.current?.focus()
            onDateChange(today)
          }}
        >
          Today
        </Button>
        <TextInput
          ref={dateInputRef}
          type="date"
          aria-label="Choose date"
          className={styles.dateInput}
          value={date}
          onChange={(event) => {
            if (isValidDate(event.target.value)) onDateChange(event.target.value)
          }}
        />
      </div>
    </nav>
  )
}
