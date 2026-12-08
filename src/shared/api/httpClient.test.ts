import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { server } from '@/mocks/node'
import { ApiError, createHttpClient, isApiError, NETWORK_ERROR_CODE } from './httpClient'

const client = createHttpClient({ baseUrl: '/test-api' })

async function catchError<T>(promise: Promise<T>): Promise<Error> {
  try {
    await promise
  } catch (error) {
    if (error instanceof Error) return error
  }
  throw new Error('Expected the request to fail')
}

describe('httpClient', () => {
  it('sends query parameters and parses the JSON response', async () => {
    server.use(
      http.get('/test-api/items', ({ request }) =>
        HttpResponse.json({ search: new URL(request.url).searchParams.get('q') }),
      ),
    )

    await expect(
      client.get<{ search: string }>('/items', { query: { q: 'a&b c' } }),
    ).resolves.toEqual({
      search: 'a&b c',
    })
  })

  it('sends the body as JSON', async () => {
    server.use(
      http.post('/test-api/items', async ({ request }) =>
        HttpResponse.json({
          contentType: request.headers.get('Content-Type'),
          received: await request.json(),
        }),
      ),
    )

    await expect(client.post('/items', { name: 'x' })).resolves.toEqual({
      contentType: 'application/json',
      received: { name: 'x' },
    })
  })

  it('resolves DELETE with an empty 204 response', async () => {
    server.use(http.delete('/test-api/items/1', () => new HttpResponse(null, { status: 204 })))

    await expect(client.delete('/items/1')).resolves.toBeUndefined()
  })

  it('throws ApiError with the server error body', async () => {
    server.use(
      http.post('/test-api/items', () =>
        HttpResponse.json(
          { code: 'CONFLICT', message: 'Taken', details: [{ field: 'start', code: 'OVERLAP' }] },
          { status: 409 },
        ),
      ),
    )

    const error = await catchError(client.post('/items', {}))

    expect(isApiError(error, 409)).toBe(true)
    expect(error).toMatchObject({
      status: 409,
      code: 'CONFLICT',
      message: 'Taken',
      details: [{ field: 'start', code: 'OVERLAP' }],
    })
  })

  it('falls back to a generic error when the error body is not the expected JSON', async () => {
    server.use(http.get('/test-api/items', () => new HttpResponse('Bad gateway', { status: 502 })))

    const error = await catchError(client.get('/items'))

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR', details: [] })
  })

  it('maps network failures to a NETWORK_ERROR ApiError', async () => {
    server.use(http.get('/test-api/items', () => HttpResponse.error()))

    const error = await catchError(client.get('/items'))

    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE })
  })

  it('rethrows aborts as-is so callers can ignore them', async () => {
    server.use(http.get('/test-api/items', () => HttpResponse.json([])))
    const controller = new AbortController()
    controller.abort()

    const error = await catchError(client.get('/items', { signal: controller.signal }))

    expect(error.name).toBe('AbortError')
    expect(isApiError(error)).toBe(false)
  })
})
