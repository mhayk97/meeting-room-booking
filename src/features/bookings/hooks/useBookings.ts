import { useQuery } from '@tanstack/react-query'
import { bookingsApi } from '../api/bookingsApi'
import { isValidDate } from '../domain/time'
import { bookingKeys } from './queryKeys'

export function useBookings(date: string) {
  return useQuery({
    queryKey: bookingKeys.byDate(date),
    queryFn: ({ signal }) => bookingsApi.list(date, signal),
    enabled: isValidDate(date),
  })
}
