import type { ReactNode } from 'react'
import { cx } from '@/shared/lib/cx'
import { Skeleton } from '@/shared/ui/Skeleton/Skeleton'
import { WORKING_DAY_END_MINUTES } from '../../domain/constants'
import { formatTime } from '../../domain/time'
import type { Booking } from '../../domain/types'
import { formatDuration, formatTimeRange } from '../../lib/format'
import { buildDaySchedule, getDuration, type ScheduleSegment } from '../../lib/schedule'
import styles from './DayTimeline.module.css'

type DayTimelineProps = {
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
export function DayTimeline({ date, bookings, now }: DayTimelineProps) {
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
            <SegmentBlock segment={segment} />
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
  /** Right-hand side of the block: status badge (and booking actions). */
  aside?: ReactNode
}

function getSegmentContent(segment: ScheduleSegment): SegmentContent {
  switch (segment.kind) {
    case 'booking': {
      const { booking, status } = segment
      return {
        className: cx(styles.booking, status === 'ended' && styles.ended),
        title: (
          <>
            <span className="visually-hidden">Booked: </span>
            {booking.title ?? 'Untitled booking'}
          </>
        ),
        aside: status !== 'upcoming' && (
          <span className={cx(styles.status, status === 'in-progress' && styles.live)}>
            {BOOKING_STATUS_LABELS[status]}
          </span>
        ),
      }
    }
    case 'free':
      return segment.isBookable
        ? { className: styles.free, title: 'Available' }
        : { className: styles.tooShort, title: 'Too short to book' }
    case 'past':
      return { className: styles.past, title: 'Past' }
  }
}

function SegmentBlock({ segment }: { segment: ScheduleSegment }) {
  const { className, title, aside } = getSegmentContent(segment)

  return (
    <div className={cx(styles.block, className)}>
      <div className={styles.blockInfo}>
        <p className={styles.blockTitle}>{title}</p>
        <p className={styles.blockMeta}>
          {formatTimeRange(segment.range)} · {formatDuration(getDuration(segment.range))}
        </p>
      </div>
      {aside && <div className={styles.blockAside}>{aside}</div>}
    </div>
  )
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
