import {
  delay,
  http,
  HttpResponse,
  type DefaultBodyType,
  type HttpResponseResolver,
  type PathParams,
} from 'msw'
import { BOOKINGS_API_PATH, type BookingsApiErrorCode } from '@/features/bookings/api/contract'
import {
  canModifyBooking,
  normalizeTitle,
  validateBookingInput,
} from '@/features/bookings/domain/rules'
import type { Booking, BookingError, BookingInput } from '@/features/bookings/domain/types'
import { API_BASE_URL } from '@/shared/api/client'
import type { ApiErrorBody } from '@/shared/api/httpClient'
import { applyConflictSimulation } from './conflictSimulation'
import { db } from './db'
import { createBookingSchema, dateSchema, updateBookingSchema } from './schemas'

const BOOKINGS_URL = `${API_BASE_URL}${BOOKINGS_API_PATH}`

type Resolver<
  ResponseBody extends DefaultBodyType,
  Params extends PathParams = PathParams,
> = HttpResponseResolver<Params, DefaultBodyType, ResponseBody | ApiErrorBody>
type BookingParams = { id: string }

function errorResponse(
  status: number,
  code: BookingsApiErrorCode,
  message: string,
  details?: BookingError[],
) {
  return HttpResponse.json<ApiErrorBody>({ code, message, details }, { status })
}

const badRequest = (message: string) => errorResponse(400, 'BAD_REQUEST', message)

const notFound = () => errorResponse(404, 'NOT_FOUND', 'Booking not found.')

const locked = () =>
  errorResponse(
    403,
    'BOOKING_LOCKED',
    'This booking has already started and can no longer be changed.',
  )

/** Overlap alone means the request was valid but lost a race: 409. Anything else is 422. */
function validationErrorResponse(errors: BookingError[]) {
  const isConflictOnly = errors.every((error) => error.code === 'OVERLAP')
  return isConflictOnly
    ? errorResponse(409, 'CONFLICT', 'This time slot is already booked.', errors)
    : errorResponse(422, 'VALIDATION_ERROR', 'The booking is invalid.', errors)
}

type SaveResult = { booking: Booking } | { errors: BookingError[] }

/** Runs the shared domain validation (plus the optional conflict simulation) and saves if valid. */
function saveIfValid(
  input: BookingInput,
  save: (input: BookingInput) => Booking,
  excludeId?: string,
): SaveResult {
  const now = new Date()
  applyConflictSimulation(input, now, excludeId)

  const errors = validateBookingInput(input, db.all(), now, excludeId)
  return errors.length > 0 ? { errors } : { booking: save(input) }
}

async function readJson(request: Request) {
  try {
    const body: object = await request.json()
    return body
  } catch {
    return null
  }
}

const listBookings: Resolver<Booking[]> = async ({ request }) => {
  await delay()

  const date = dateSchema.safeParse(new URL(request.url).searchParams.get('date'))
  if (!date.success) return badRequest('Query parameter "date" must be a valid YYYY-MM-DD date.')

  return HttpResponse.json(db.listByDate(date.data))
}

const createBooking: Resolver<Booking> = async ({ request }) => {
  await delay()

  const payload = createBookingSchema.safeParse(await readJson(request))
  if (!payload.success) return badRequest('Invalid booking payload.')

  const input: BookingInput = { ...payload.data, title: normalizeTitle(payload.data.title) }
  const result = saveIfValid(input, db.insert)
  if ('errors' in result) return validationErrorResponse(result.errors)

  return HttpResponse.json(result.booking, { status: 201 })
}

const updateBooking: Resolver<Booking, BookingParams> = async ({ request, params }) => {
  await delay()

  const payload = updateBookingSchema.safeParse(await readJson(request))
  if (!payload.success) return badRequest('Invalid booking payload.')

  // No awaits from here on: read, validate and write must not interleave with other requests.
  const existing = db.findById(params.id)
  if (!existing) return notFound()
  if (!canModifyBooking(existing, new Date())) return locked()

  const patch = payload.data
  const merged: BookingInput = {
    date: patch.date ?? existing.date,
    start: patch.start ?? existing.start,
    end: patch.end ?? existing.end,
    title: patch.title === undefined ? existing.title : normalizeTitle(patch.title),
  }

  const result = saveIfValid(
    merged,
    (input) => db.replace({ ...input, id: existing.id }),
    existing.id,
  )
  if ('errors' in result) return validationErrorResponse(result.errors)

  return HttpResponse.json(result.booking)
}

const deleteBooking: Resolver<null, BookingParams> = async ({ params }) => {
  await delay()

  const existing = db.findById(params.id)
  if (!existing) return notFound()
  if (!canModifyBooking(existing, new Date())) return locked()

  db.remove(existing.id)
  return new HttpResponse(null, { status: 204 })
}

export const handlers = [
  http.get(BOOKINGS_URL, listBookings),
  http.post(BOOKINGS_URL, createBooking),
  http.patch(`${BOOKINGS_URL}/:id`, updateBooking),
  http.delete(`${BOOKINGS_URL}/:id`, deleteBooking),
]
