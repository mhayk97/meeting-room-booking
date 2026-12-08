export const bookingKeys = {
  all: ['bookings'] as const,
  byDate: (date: string) => [...bookingKeys.all, 'date', date] as const,
}
