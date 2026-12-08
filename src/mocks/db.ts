import type { Booking, BookingInput } from '@/features/bookings/domain/types'

let bookings: Booking[] = []

/** In-memory booking store. Returns copies so callers cannot mutate stored data. */
export const db = {
  all: (): Booking[] => bookings.map((booking) => ({ ...booking })),

  listByDate: (date: string): Booking[] =>
    bookings
      .filter((booking) => booking.date === date)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((booking) => ({ ...booking })),

  findById: (id: string): Booking | undefined => {
    const booking = bookings.find((item) => item.id === id)
    return booking ? { ...booking } : undefined
  },

  insert: (input: BookingInput): Booking => {
    const booking: Booking = { ...input, id: crypto.randomUUID() }
    bookings = [...bookings, booking]
    return { ...booking }
  },

  replace: (booking: Booking): Booking => {
    bookings = bookings.map((item) => (item.id === booking.id ? { ...booking } : item))
    return { ...booking }
  },

  remove: (id: string): void => {
    bookings = bookings.filter((booking) => booking.id !== id)
  },

  reset: (initial: Booking[] = []): void => {
    bookings = initial.map((booking) => ({ ...booking }))
  },
}
