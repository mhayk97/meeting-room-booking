import { z } from 'zod'
import { isValidDate, parseTime } from '@/features/bookings/domain/time'

/**
 * Runtime shape checks for incoming JSON. Business rules are not duplicated here;
 * they run afterwards through the shared domain validation.
 */
export const dateSchema = z
  .string()
  .refine(isValidDate, { message: 'Expected a valid date in YYYY-MM-DD format' })

const timeSchema = z.string().refine((value) => parseTime(value) !== null, {
  message: 'Expected a valid time in HH:mm format',
})

export const createBookingSchema = z.strictObject({
  date: dateSchema,
  start: timeSchema,
  end: timeSchema,
  title: z.string().optional(),
})

export const updateBookingSchema = createBookingSchema
  .partial()
  .refine((payload) => Object.keys(payload).length > 0, {
    message: 'At least one field must be provided',
  })
