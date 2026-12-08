import { apiClient } from '@/shared/api/client'
import type { HttpClient } from '@/shared/api/httpClient'
import type { Booking } from '../domain/types'
import { BOOKINGS_API_PATH, type CreateBookingPayload, type UpdateBookingPayload } from './contract'

export function createBookingsApi(client: HttpClient) {
  const bookingPath = (id: string) => `${BOOKINGS_API_PATH}/${encodeURIComponent(id)}`

  return {
    list: (date: string, signal?: AbortSignal) =>
      client.get<Booking[]>(BOOKINGS_API_PATH, { query: { date }, signal }),

    create: (payload: CreateBookingPayload) => client.post<Booking>(BOOKINGS_API_PATH, payload),

    update: (id: string, payload: UpdateBookingPayload) =>
      client.patch<Booking>(bookingPath(id), payload),

    remove: (id: string) => client.delete(bookingPath(id)),
  }
}

export type BookingsApi = ReturnType<typeof createBookingsApi>

export const bookingsApi = createBookingsApi(apiClient)
