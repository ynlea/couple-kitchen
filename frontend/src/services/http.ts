import Taro from '@tarojs/taro'

declare const __API_BASE_URL__: string

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface ApiRequestOptions {
  path: string
  method?: ApiMethod
  data?: Record<string, unknown>
  token?: string | null
}

export class ApiError extends Error {
  constructor (
    readonly statusCode: number,
    message: string,
    readonly data: unknown
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function apiRequest<TResponse> (options: ApiRequestOptions): Promise<TResponse> {
  const header: Record<string, string> = {
    'Content-Type': 'application/json'
  }

  if (options.token) {
    header.Authorization = `Bearer ${options.token}`
  }

  const response = await Taro.request<TResponse>({
    url: buildApiUrl(options.path),
    method: options.method ?? 'GET',
    data: options.data,
    header
  })

  if (response.statusCode >= 200 && response.statusCode < 300) {
    return response.data
  }

  throw new ApiError(
    response.statusCode,
    getApiErrorMessage(response.data),
    response.data
  )
}

export function buildApiUrl (path: string) {
  const baseUrl = __API_BASE_URL__ || 'http://127.0.0.1:3000/api/v1'
  const normalizedBase = baseUrl.replace(/\/$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${normalizedBase}${normalizedPath}`
}

function getApiErrorMessage (data: unknown) {
  if (!data || typeof data !== 'object') {
    return 'Request failed.'
  }

  const maybeError = data as { message?: unknown }
  if (typeof maybeError.message === 'string') {
    return maybeError.message
  }

  if (Array.isArray(maybeError.message)) {
    return maybeError.message.join(', ')
  }

  return 'Request failed.'
}
