import { DateNavigator } from '@/features/bookings/components/DateNavigator/DateNavigator'
import {
  DayTimeline,
  DayTimelineSkeleton,
} from '@/features/bookings/components/DayTimeline/DayTimeline'
import {
  MAX_BOOKING_DURATION_MINUTES,
  MIN_BOOKING_DURATION_MINUTES,
  WORKING_DAY_END_MINUTES,
  WORKING_DAY_START_MINUTES,
} from '@/features/bookings/domain/constants'
import { formatTime, toDateKey } from '@/features/bookings/domain/time'
import { useBookings } from '@/features/bookings/hooks/useBookings'
import { formatDayLabel, formatDuration } from '@/features/bookings/lib/format'
import { useNow } from '@/shared/hooks/useNow'
import { Alert } from '@/shared/ui/Alert/Alert'
import { Button } from '@/shared/ui/Button/Button'
import styles from './BookingsPage.module.css'
import { useSelectedDate } from './useSelectedDate'

const BOOKING_RULES = `Open ${formatTime(WORKING_DAY_START_MINUTES)}–${formatTime(
  WORKING_DAY_END_MINUTES,
)} · bookings from ${formatDuration(MIN_BOOKING_DURATION_MINUTES)} to ${formatDuration(
  MAX_BOOKING_DURATION_MINUTES,
)}`

export function BookingsPage() {
  const [date, setDate] = useSelectedDate()
  const now = useNow()
  const { data: bookings, isPending, isError, isFetching, refetch } = useBookings(date)

  const retryButton = (
    <Button size="sm" isLoading={isFetching} onClick={() => void refetch()}>
      Try again
    </Button>
  )

  const renderSchedule = () => {
    if (isPending) return <DayTimelineSkeleton />

    if (!bookings) {
      return (
        <Alert tone="error" title="Couldn't load bookings" action={retryButton}>
          Check your connection and try again.
        </Alert>
      )
    }

    return (
      <>
        {isError && (
          <Alert tone="warning" title="Couldn't refresh bookings" action={retryButton}>
            Showing the last loaded schedule, it may be out of date.
          </Alert>
        )}
        <DayTimeline date={date} bookings={bookings} now={now} />
      </>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Meeting room</h1>
        <p className={styles.subtitle}>{BOOKING_RULES}</p>
      </header>

      <DateNavigator date={date} today={toDateKey(now)} onDateChange={setDate} />

      <section
        className={styles.schedule}
        aria-label={`Schedule for ${formatDayLabel(date)}`}
        aria-busy={isFetching}
      >
        {renderSchedule()}
      </section>
    </div>
  )
}
