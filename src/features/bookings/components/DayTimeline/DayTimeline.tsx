import { Pencil, Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import { IconButton } from '@/shared/ui/IconButton/IconButton'
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton'
import { WORKING_DAY_END_MINUTES } from '../../domain/constants'
import { formatTime } from '../../domain/time'
import type { Booking, TimeRange } from '../../domain/types'
import { formatDuration, formatTimeRange } from '../../lib/format'
import { buildDaySchedule, getDuration, type ScheduleSegment } from '../../lib/schedule'
import styles from './DayTimeline.module.css'

type TimelineActions = {
  /** A bookable free block was chosen; the form preselects the first slot in `range`. */
  onCreate: (range: TimeRange) => void
  onEdit: (booking: Booking) => void
  onDelete: (booking: Booking) => void
}

type DayTimelineProps = TimelineActions & {
  date: string
  bookings: Booking[]
  now: Date
}

function formatSummary(bookingCount: number, availableMinutes: number): string {
  const availability =
    availableMinutes > 0 ? `${formatDuration(availableMinutes)} available` : 'No time available'

  if (bookingCount === 0) {
    return `${availableMinutes > 0 ? 'No bookings yet' : 'No bookings'} · ${availability}`
  }
  return `${bookingCount === 1 ? '1 booking' : `${bookingCount} bookings`} · ${availability}`
}

/**
 * The working day as a chronological list; row height grows with duration.
 * An empty day still shows the timeline so free and past time are visible.
 */
export function DayTimeline({ date, bookings, now, ...actions }: DayTimelineProps) {
  const { segments, bookingCount, availableMinutes } = buildDaySchedule(date, bookings, now)

  return (
    <div className={styles.timeline}>
      <p className={styles.summary}>{formatSummary(bookingCount, availableMinutes)}</p>
      <ol className={styles.segments}>
        {segments.map((segment) => (
          <li
            key={
              segment.kind === 'booking'
                ? segment.booking.id
                : `${segment.kind}-${segment.range.start}`
            }
            className={styles.row}
            style={{ '--duration': getDuration(segment.range) }}
          >
            <span className={styles.time} aria-hidden>
              {formatTime(segment.range.start)}
            </span>
            <SegmentBlock segment={segment} actions={actions} />
          </li>
        ))}
      </ol>
      <span className={styles.dayEnd} aria-hidden>
        {formatTime(WORKING_DAY_END_MINUTES)}
      </span>
    </div>
  )
}

const BOOKING_STATUS_LABELS = { 'in-progress': 'In progress', ended: 'Ended' } as const

type SegmentContent = {
  className: string | undefined
  title: ReactNode
  /** Right-hand side of the block: status badge, booking actions or the "Book" hint. */
  aside?: ReactNode
}

function getSegmentContent(segment: ScheduleSegment, actions: TimelineActions): SegmentContent {
  switch (segment.kind) {
    case 'booking': {
      const { booking, status, range } = segment
      const name = booking.title ?? `booking ${formatTimeRange(range)}`
      return {
        className: cx(styles.booking, status === 'ended' && styles.ended),
        title: (
          <>
            <span className="visually-hidden">Booked: </span>
            {booking.title ?? 'Untitled booking'}
          </>
        ),
        aside:
          status === 'upcoming' ? (
            <>
              <IconButton
                icon={Pencil}
                label={`Edit ${name}`}
                size="sm"
                onClick={() => actions.onEdit(booking)}
              />
              <IconButton
                icon={Trash2}
                label={`Delete ${name}`}
                size="sm"
                onClick={() => actions.onDelete(booking)}
              />
            </>
          ) : (
            <span className={cx(styles.status, status === 'in-progress' && styles.live)}>
              {BOOKING_STATUS_LABELS[status]}
            </span>
          ),
      }
    }
    case 'free':
      return segment.isBookable
        ? {
            className: styles.free,
            title: 'Available',
            aside: (
              <span className={styles.bookHint}>
                <Plus size={14} aria-hidden />
                Book
              </span>
            ),
          }
        : { className: styles.tooShort, title: 'Too short to book' }
    case 'past':
      return { className: styles.past, title: 'Past' }
  }
}

function SegmentBlock({
  segment,
  actions,
}: {
  segment: ScheduleSegment
  actions: TimelineActions
}) {
  const { className, title, aside } = getSegmentContent(segment, actions)
  const content = (
    <>
      <span className={styles.blockInfo}>
        <span className={styles.blockTitle}>{title}</span>
        <span className={styles.blockMeta}>
          {formatTimeRange(segment.range)} · {formatDuration(getDuration(segment.range))}
        </span>
      </span>
      {aside && <span className={styles.blockAside}>{aside}</span>}
    </>
  )

  if (segment.kind === 'free' && segment.isBookable) {
    return (
      <button
        type="button"
        className={cx(styles.block, styles.clickable, className)}
        aria-label={`Book a time between ${formatTimeRange(segment.range)}`}
        onClick={() => actions.onCreate(segment.range)}
      >
        {content}
      </button>
    )
  }

  return <div className={cx(styles.block, className)}>{content}</div>
}

const SKELETON_HEIGHTS = [44, 96, 44, 72]

export function DayTimelineSkeleton() {
  return (
    <div className={styles.timeline} role="status">
      <span className="visually-hidden">Loading bookings…</span>
      <Skeleton width={160} height={14} />
      <div className={styles.segments}>
        {SKELETON_HEIGHTS.map((height, index) => (
          <div key={index} className={styles.row}>
            <Skeleton width={36} height={12} />
            <Skeleton height={height} className={styles.skeletonBlock} />
          </div>
        ))}
      </div>
    </div>
  )
}
