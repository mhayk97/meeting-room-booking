import { Plus } from 'lucide-react'
import { useState } from 'react'
import { BookingDialog } from '@/features/bookings/components/BookingDialog/BookingDialog'
import { DateNavigator } from '@/features/bookings/components/DateNavigator/DateNavigator'
import {
  DayTimeline,
  DayTimelineSkeleton,
} from '@/features/bookings/components/DayTimeline/DayTimeline'
import { DeleteBookingDialog } from '@/features/bookings/components/DeleteBookingDialog/DeleteBookingDialog'
import {
  MAX_BOOKING_DURATION_MINUTES,
  MIN_BOOKING_DURATION_MINUTES,
  WORKING_DAY_END_MINUTES,
  WORKING_DAY_START_MINUTES,
} from '@/features/bookings/domain/constants'
import { formatTime, toDateKey } from '@/features/bookings/domain/time'
import type { Booking } from '@/features/bookings/domain/types'
import { useBookings } from '@/features/bookings/hooks/useBookings'
import type { BookingFormMode } from '@/features/bookings/lib/bookingForm'
import { formatDayLabel, formatDuration } from '@/features/bookings/lib/format'
import { hasBookableTime } from '@/features/bookings/lib/timeOptions'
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

type OpenDialog = { type: 'form'; mode: BookingFormMode } | { type: 'delete'; booking: Booking }

export function BookingsPage() {
  const [date, setDate] = useSelectedDate()
  const now = useNow()
  const { data: bookings, isPending, isError, isFetching, refetch } = useBookings(date)
  const [dialog, setDialog] = useState<OpenDialog | null>(null)

  const canCreate = bookings !== undefined && hasBookableTime(date, bookings, now)
  const closeDialog = () => setDialog(null)
  const openCreate = (preferredStart?: number) =>
    setDialog({ type: 'form', mode: { type: 'create', date, preferredStart } })

  const handleSaved = (saved: Booking) => {
    closeDialog()
    if (saved.date !== date) setDate(saved.date)
  }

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
        <DayTimeline
          date={date}
          bookings={bookings}
          now={now}
          onCreate={(range) => openCreate(range.start)}
          onEdit={(booking) => setDialog({ type: 'form', mode: { type: 'edit', booking } })}
          onDelete={(booking) => setDialog({ type: 'delete', booking })}
        />
      </>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h1 className={styles.title}>Meeting room</h1>
          <p className={styles.subtitle}>{BOOKING_RULES}</p>
        </div>
        <Button
          variant="primary"
          className={styles.createButton}
          disabled={!canCreate}
          onClick={() => openCreate()}
        >
          <Plus size={16} aria-hidden />
          New booking
        </Button>
      </header>

      <DateNavigator date={date} today={toDateKey(now)} onDateChange={setDate} />

      <section
        className={styles.schedule}
        aria-label={`Schedule for ${formatDayLabel(date)}`}
        aria-busy={isFetching}
      >
        {renderSchedule()}
      </section>

      {dialog?.type === 'form' && (
        <BookingDialog mode={dialog.mode} now={now} onClose={closeDialog} onSaved={handleSaved} />
      )}
      {dialog?.type === 'delete' && (
        <DeleteBookingDialog booking={dialog.booking} onClose={closeDialog} />
      )}
    </div>
  )
}
