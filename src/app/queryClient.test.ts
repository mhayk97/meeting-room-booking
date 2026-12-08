import { describe, expect, it } from 'vitest'
import { ApiError, NETWORK_ERROR_CODE } from '@/shared/api/httpClient'
import { shouldRetryQuery } from './queryClient'

const apiError = (status: number, code = 'X') => new ApiError(status, { code, message: 'x' })

describe('shouldRetryQuery', () => {
  it.each([400, 403, 404, 409, 422])('does not retry %i responses', (status) => {
    expect(shouldRetryQuery(0, apiError(status))).toBe(false)
  })

  it('retries network and server errors up to two times', () => {
    const networkError = apiError(0, NETWORK_ERROR_CODE)
    expect(shouldRetryQuery(0, networkError)).toBe(true)
    expect(shouldRetryQuery(1, apiError(500))).toBe(true)
    expect(shouldRetryQuery(2, apiError(503))).toBe(false)
  })

  it('retries unexpected errors the same way', () => {
    expect(shouldRetryQuery(0, new Error('boom'))).toBe(true)
  })
})
