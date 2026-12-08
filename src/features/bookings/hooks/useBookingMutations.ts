import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/shared/api/httpClient'
import { bookingsApi } from '../api/bookingsApi'
import type { CreateBookingPayload, UpdateBookingPayload } from '../api/contract'
import type { Booking } from '../domain/types'
import { bookingKeys } from './queryKeys'

export type UpdateBookingVariables = {
  /** The booking as it was before the update; its date is the "original" date. */
  booking: Booking
  changes: UpdateBookingPayload
}

/** Refetches the given dates once each; resolves when active queries are refreshed. */
function refreshDates(queryClient: QueryClient, dates: string[]) {
  return Promise.all(
    [...new Set(dates)].map((date) =>
      queryClient.invalidateQueries({ queryKey: bookingKeys.byDate(date) }),
    ),
  )
}

/** The booking was deleted or has started elsewhere: our copy of its date is outdated. */
const isStaleBookingError = (error: Error) => isApiError(error, 404) || isApiError(error, 403)

export function useCreateBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateBookingPayload) => bookingsApi.create(payload),
    onSuccess: (created) => refreshDates(queryClient, [created.date]),
    onError: (error, payload) => {
      if (isApiError(error, 409)) return refreshDates(queryClient, [payload.date])
    },
  })
}

export function useUpdateBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ booking, changes }: UpdateBookingVariables) =>
      bookingsApi.update(booking.id, changes),
    onSuccess: (updated, { booking }) => refreshDates(queryClient, [booking.date, updated.date]),
    onError: (error, { booking, changes }) => {
      if (isApiError(error, 409)) return refreshDates(queryClient, [changes.date ?? booking.date])
      if (isStaleBookingError(error)) return refreshDates(queryClient, [booking.date])
    },
  })
}

export function useDeleteBooking() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (booking: Booking) => bookingsApi.remove(booking.id),
    onSuccess: (_, booking) => refreshDates(queryClient, [booking.date]),
    onError: (error, booking) => {
      if (isStaleBookingError(error)) return refreshDates(queryClient, [booking.date])
    },
  })
}
