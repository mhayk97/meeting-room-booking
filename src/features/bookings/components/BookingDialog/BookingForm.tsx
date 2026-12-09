import { Alert } from '@/shared/ui/Alert/Alert'
import { Button } from '@/shared/ui/Button/Button'
import { DialogActions } from '@/shared/ui/Dialog/Dialog'
import { FormField } from '@/shared/ui/FormField/FormField'
import { TextInput } from '@/shared/ui/TextInput/TextInput'
import { TimeField } from '../TimeField/TimeField'
import { TITLE_MAX_LENGTH } from '../../domain/constants'
import { getMutationErrorMessage } from '../../lib/errorMessages'
import styles from './BookingForm.module.css'
import type { BookingFormState } from './useBookingForm'

type BookingFormProps = {
  form: BookingFormState
  onCancel: () => void
}

export function BookingForm({ form, onCancel }: BookingFormProps) {
  const { fields, errors, submitError, isTargetLoading, isSubmitting } = form
  const submitErrorMessage =
    submitError &&
    getMutationErrorMessage(submitError, 'save', { isScheduleStale: form.isTargetError })

  return (
    <form className={styles.form} onSubmit={form.onSubmit} noValidate>
      {submitErrorMessage && (
        <Alert tone="error" title={submitErrorMessage.title}>
          {submitErrorMessage.message}
        </Alert>
      )}
      {form.isTargetError && (
        <Alert
          tone="error"
          title="Couldn't check availability for this date"
          action={
            <Button size="sm" onClick={form.retryTarget}>
              Try again
            </Button>
          }
        />
      )}

      <FormField
        label="Date"
        error={errors.date?.message}
        hint={isTargetLoading ? 'Checking availability…' : undefined}
      >
        {(control) => (
          <TextInput
            type="date"
            min={form.today}
            {...control}
            {...fields.date}
            disabled={isSubmitting}
          />
        )}
      </FormField>

      <div className={styles.times}>
        <FormField label="Start" error={errors.start?.message}>
          {(control) => (
            <TimeField
              {...control}
              {...fields.start}
              value={form.start}
              options={form.startOptions}
              disabled={isTargetLoading || isSubmitting}
              suggestionName="start times"
            />
          )}
        </FormField>
        <FormField label="End" error={errors.end?.message}>
          {(control) => (
            <TimeField
              {...control}
              {...fields.end}
              value={form.end}
              options={form.endOptions}
              disabled={isTargetLoading || isSubmitting}
              suggestionName="end times"
            />
          )}
        </FormField>
      </div>

      <FormField
        label="Title"
        hint={`Optional, up to ${TITLE_MAX_LENGTH} characters`}
        error={errors.title?.message}
      >
        {(control) => (
          <TextInput
            placeholder="e.g. Team sync"
            autoComplete="off"
            {...control}
            {...fields.title}
            disabled={isSubmitting}
          />
        )}
      </FormField>

      <DialogActions>
        <Button onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={!form.canSubmit}>
          {form.isEdit ? 'Save changes' : 'Create booking'}
        </Button>
      </DialogActions>
    </form>
  )
}
