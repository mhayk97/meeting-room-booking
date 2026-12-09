import { isApiError } from '@/shared/api/httpClient'
import { Alert } from '@/shared/ui/Alert/Alert'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog/ConfirmDialog'
import { toTimeRange } from '../../domain/rules'
import type { Booking } from '../../domain/types'
import { useDeleteBooking } from '../../hooks/useBookingMutations'
import { getMutationErrorMessage } from '../../lib/errorMessages'
import { formatDayLabel, formatTimeRange } from '../../lib/format'

type DeleteBookingDialogProps = {
  booking: Booking
  onClose: () => void
}

function describeBooking(booking: Booking): string {
  const range = toTimeRange(booking)
  const when = `${formatDayLabel(booking.date)}${range ? `, ${formatTimeRange(range)}` : ''}`
  return booking.title ? `"${booking.title}" on ${when}` : `The booking on ${when}`
}

/** Render it only while open. A booking that is already gone (404) counts as deleted. */
export function DeleteBookingDialog({ booking, onClose }: DeleteBookingDialogProps) {
  const deleteBooking = useDeleteBooking()
  const errorMessage = deleteBooking.error && getMutationErrorMessage(deleteBooking.error, 'delete')
  // The booking has started: retrying cannot succeed.
  const isLocked = deleteBooking.error !== null && isApiError(deleteBooking.error, 403)

  const confirm = () =>
    deleteBooking.mutate(booking, {
      onSuccess: onClose,
      onError: (error) => {
        if (isApiError(error, 404)) onClose()
      },
    })

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title="Delete booking?"
      description={`${describeBooking(booking)} will be removed. This can't be undone.`}
      confirmLabel="Delete"
      onConfirm={confirm}
      isConfirming={deleteBooking.isPending}
      isConfirmDisabled={isLocked}
    >
      {errorMessage && (
        <Alert tone="error" title={errorMessage.title}>
          {errorMessage.message}
        </Alert>
      )}
    </ConfirmDialog>
  )
}
