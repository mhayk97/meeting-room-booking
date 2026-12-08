export type ApiErrorDetail = {
  field: string
  code: string
}

/** Error body shape shared by the client and the (mock) server. */
export type ApiErrorBody = {
  code: string
  message: string
  details?: ApiErrorDetail[]
}

export const NETWORK_ERROR_CODE = 'NETWORK_ERROR'
export const UNKNOWN_ERROR_CODE = 'UNKNOWN_ERROR'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiErrorDetail[]

  constructor(status: number, body: ApiErrorBody) {
    super(body.message)
    this.name = 'ApiError'
    this.status = status
    this.code = body.code
    this.details = body.details ?? []
  }
}

export function isApiError(error: Error | null, status?: number): error is ApiError {
  return error instanceof ApiError && (status === undefined || error.status === status)
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE'

type RequestOptions = {
  query?: Record<string, string>
  body?: object
  signal?: AbortSignal
}

type HttpClientConfig = {
  baseUrl: string
}

export function createHttpClient({ baseUrl }: HttpClientConfig) {
  function buildUrl(path: string, query?: Record<string, string>): URL {
    const url = new URL(`${baseUrl}${path}`, window.location.origin)
    Object.entries(query ?? {}).forEach(([key, value]) => url.searchParams.set(key, value))
    return url
  }

  async function send(method: HttpMethod, path: string, options: RequestOptions) {
    let response: Response
    try {
      response = await fetch(buildUrl(path, options.query), {
        method,
        signal: options.signal,
        headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
        body: options.body ? JSON.stringify(options.body) : undefined,
      })
    } catch (error) {
      if (options.signal?.aborted) throw error
      throw new ApiError(0, { code: NETWORK_ERROR_CODE, message: 'Network error' })
    }

    if (!response.ok) throw new ApiError(response.status, await readErrorBody(response))
    return response
  }

  async function request<T>(method: HttpMethod, path: string, options: RequestOptions = {}) {
    const response = await send(method, path, options)
    const data: T = await response.json()
    return data
  }

  return {
    get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
      request<T>('GET', path, options),
    post: <T>(path: string, body: object, options?: RequestOptions) =>
      request<T>('POST', path, { ...options, body }),
    patch: <T>(path: string, body: object, options?: RequestOptions) =>
      request<T>('PATCH', path, { ...options, body }),
    delete: async (path: string, options?: Omit<RequestOptions, 'body'>): Promise<void> => {
      await send('DELETE', path, options ?? {})
    },
  }
}

export type HttpClient = ReturnType<typeof createHttpClient>

async function readErrorBody(response: Response): Promise<ApiErrorBody> {
  const fallback: ApiErrorBody = {
    code: UNKNOWN_ERROR_CODE,
    message: `Request failed with status ${response.status}`,
  }

  try {
    const body: Partial<ApiErrorBody> = await response.json()
    return typeof body.code === 'string' && typeof body.message === 'string'
      ? { code: body.code, message: body.message, details: body.details }
      : fallback
  } catch {
    return fallback
  }
}
