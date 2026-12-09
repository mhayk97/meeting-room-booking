import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { isApiError } from '@/shared/api/httpClient'
import { getFreeIntervals } from '../../domain/availability'
import { isValidDate, parseTime, toDateKey } from '../../domain/time'
import type { Booking } from '../../domain/types'
import { useCreateBooking, useUpdateBooking } from '../../hooks/useBookingMutations'
import { useBookings } from '../../hooks/useBookings'
import { bookingKeys } from '../../hooks/queryKeys'
import {
  bookingFormResolver,
  getInitialFormValues,
  toCreatePayload,
  toUpdatePayload,
  type BookingFormContext,
  type BookingFormMode,
  type BookingFormValues,
} from '../../lib/bookingForm'
import { getServerFieldErrors } from '../../lib/errorMessages'
import { adjustEndForStart, buildTimeFieldOptions, isAvailableStart } from '../../lib/timeOptions'

type UseBookingFormOptions = {
  mode: BookingFormMode
  now: Date
  onSaved: (booking: Booking) => void
}

export function useBookingForm({ mode, now, onSaved }: UseBookingFormOptions) {
  const booking = mode.type === 'edit' ? mode.booking : undefined
  const queryClient = useQueryClient()
  const getBookings = (date: string) =>
    queryClient.getQueryData<Booking[]>(bookingKeys.byDate(date))

  const [defaultValues] = useState(() => {
    const initialDate = mode.type === 'edit' ? mode.booking.date : mode.date
    const initialBookings = getBookings(initialDate)
    return getInitialFormValues(
      mode,
      initialBookings ? getFreeIntervals(initialDate, initialBookings, now, booking?.id) : null,
    )
  })
  const form = useForm<BookingFormValues, BookingFormContext>({
    defaultValues,
    resolver: bookingFormResolver,
    context: { getBookings, excludeId: booking?.id },
  })
  const {
    register,
    control,
    getValues,
    setValue,
    setError,
    clearErrors,
    trigger,
    handleSubmit,
    formState,
  } = form
  const { isSubmitted, isSubmitting, isDirty, errors } = formState

  const [targetDate, start, end] = useWatch({ control, name: ['date', 'start', 'end'] })
  const targetQuery = useBookings(targetDate)
  const targetBookings = targetQuery.data
  // A failed (re)fetch leaves outdated bookings in the cache: availability is unknown then.
  const isTargetError = targetQuery.isError
  const freeIntervals =
    targetBookings && !isTargetError
      ? getFreeIntervals(targetDate, targetBookings, now, booking?.id)
      : null
  const { startOptions, endOptions } = buildTimeFieldOptions(freeIntervals, start, end)

  const createBooking = useCreateBooking()
  const updateBooking = useUpdateBooking()
  const [submitError, setSubmitError] = useState<Error | null>(null)

  // Fresh bookings (e.g. refetched after a 409) can invalidate values that passed before.
  useEffect(() => {
    if (isSubmitted && targetBookings) void trigger()
  }, [isSubmitted, targetBookings, trigger])

  const isTargetLoading = isValidDate(targetDate) && targetQuery.isPending
  // The booking is gone or has started: retrying cannot succeed.
  const isBookingUnavailable =
    submitError !== null && (isApiError(submitError, 403) || isApiError(submitError, 404))

  // A valid HH:mm clears a format error while typing. Overlap and the other rules wait for commit or blur.
  const clearFormatError = (field: 'start' | 'end', draft: string) => {
    if (errors[field]?.type === 'INVALID_TIME' && parseTime(draft) !== null) clearErrors(field)
  }

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      const saved = booking
        ? await updateBooking.mutateAsync({ booking, changes: toUpdatePayload(values) })
        : await createBooking.mutateAsync(toCreatePayload(values))
      onSaved(saved)
    } catch (error) {
      if (!(error instanceof Error)) throw error
      setSubmitError(error)
      getServerFieldErrors(error).forEach(({ field, message }) =>
        setError(field, { type: 'server', message }),
      )
    }
  })

  return {
    isEdit: booking !== undefined,
    today: toDateKey(now),
    errors,
    start,
    end,
    startOptions,
    endOptions,
    submitError,
    isSubmitting,
    isTargetLoading,
    isTargetError,
    retryTarget: () => void targetQuery.refetch(),
    canSubmit:
      !isTargetLoading &&
      !isTargetError &&
      !isBookingUnavailable &&
      (booking === undefined || isDirty),
    onSubmit,
    fields: {
      date: register('date'),
      start: {
        ...register('start', {
          // The time field reports a change only once the text is committed (suggestion, Enter or blur).
          // Follow the end then, and only for a start that can actually be booked.
          onChange: (event: ChangeEvent<HTMLInputElement>) => {
            const startMinutes = parseTime(event.target.value)
            if (
              freeIntervals &&
              startMinutes !== null &&
              isAvailableStart(startMinutes, freeIntervals)
            ) {
              const nextEnd = adjustEndForStart(event.target.value, getValues('end'), freeIntervals)
              if (nextEnd !== getValues('end')) {
                setValue('end', nextEnd, { shouldDirty: true, shouldValidate: isSubmitted })
                void trigger('end')
              }
            }
            void trigger('start')
          },
          onBlur: () => void trigger('start'),
        }),
        onDraftChange: (draft: string) => clearFormatError('start', draft),
      },
      end: {
        ...register('end', {
          onChange: () => void trigger('end'),
          onBlur: () => void trigger('end'),
        }),
        onDraftChange: (draft: string) => clearFormatError('end', draft),
      },
      title: register('title'),
    },
  }
}

export type BookingFormState = ReturnType<typeof useBookingForm>
