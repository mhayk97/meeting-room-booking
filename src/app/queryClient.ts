import { QueryClient } from '@tanstack/react-query'
import { isApiError } from '@/shared/api/httpClient'

const MAX_QUERY_RETRIES = 2

/** Client errors (4xx) will not succeed on retry; network and server errors might. */
export function shouldRetryQuery(failureCount: number, error: Error): boolean {
  if (isApiError(error) && error.status >= 400 && error.status < 500) return false
  return failureCount < MAX_QUERY_RETRIES
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetryQuery, staleTime: 30_000 },
      mutations: { retry: false },
    },
  })
}
