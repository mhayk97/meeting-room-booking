import { createHttpClient } from './httpClient'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'

export const apiClient = createHttpClient({ baseUrl: API_BASE_URL })
