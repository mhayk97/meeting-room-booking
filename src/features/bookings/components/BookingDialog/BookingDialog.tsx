import { Dialog } from '@/shared/ui/Dialog/Dialog'
import type { Booking } from '../../domain/types'
import type { BookingFormMode } from '../../lib/bookingForm'
import { BookingForm } from './BookingForm'
import { useBookingForm } from './useBookingForm'

type BookingDialogProps = {
  mode: BookingFormMode
  now: Date
  onClose: () => void
  onSaved: (booking: Booking) => void
}

/** Create or edit a booking. Render it only while open, so every opening starts fresh. */
export function BookingDialog({ mode, now, onClose, onSaved }: BookingDialogProps) {
  const form = useBookingForm({ mode, now, onSaved })

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={mode.type === 'edit' ? 'Edit booking' : 'New booking'}
      isBusy={form.isSubmitting}
    >
      <BookingForm form={form} onCancel={onClose} />
    </Dialog>
  )
}
