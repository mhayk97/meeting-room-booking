export type Booking = {
  id: string
  /** Local calendar date, YYYY-MM-DD */
  date: string
  /** Local time, HH:mm */
  start: string
  /** Local time, HH:mm */
  end: string
  title?: string
}

export type BookingInput = Omit<Booking, 'id'>

/** Minutes since local midnight, end exclusive */
export type TimeRange = {
  start: number
  end: number
}

export type BookingField = 'date' | 'start' | 'end' | 'title'

export type BookingErrorCode =
  | 'INVALID_DATE'
  | 'INVALID_TIME'
  | 'START_NOT_BEFORE_END'
  | 'OUTSIDE_WORKING_HOURS'
  | 'TOO_SHORT'
  | 'TOO_LONG'
  | 'PAST_DATE'
  | 'PAST_TIME'
  | 'OVERLAP'
  | 'TITLE_TOO_LONG'

export type BookingError = {
  code: BookingErrorCode
  field: BookingField
}
