import { getApiBaseUrl } from '../config/env'
import { clearAuthStorage, getAuthToken, setAuthToken } from '../utils/storage'

const AUTH_NO_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
])

let refreshPromise = null
let unauthorizedHandler = null
let sessionRefreshedHandler = null

export function registerAuthHandlers({ onUnauthorized, onSessionRefreshed } = {}) {
  unauthorizedHandler = onUnauthorized || null
  sessionRefreshedHandler = onSessionRefreshed || null
}

/**
 * Error raised for failed API calls with HTTP status metadata.
 */
export class ApiError extends Error {
  constructor(
    message,
    { status = null, isNetworkError = false, fieldErrors = null, details = null } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.isNetworkError = isNetworkError
    this.fieldErrors = fieldErrors
    this.details = details
  }
}

function buildUrl(path, params) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `${getApiBaseUrl()}${normalizedPath}`
  if (!params) {
    return url
  }

  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value))
    }
  })

  const query = searchParams.toString()
  return query ? `${url}?${query}` : url
}

async function performRefreshToken() {
  if (refreshPromise) {
    return refreshPromise
  }

  refreshPromise = (async () => {
    const endpoint = buildUrl('/auth/refresh')
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    })

    if (!response.ok) {
      throw new ApiError('Session expired. Please sign in again.', {
        status: response.status,
      })
    }

    const data = await response.json().catch(() => ({}))
    if (!data?.accessToken) {
      throw new ApiError('Invalid refresh response.', { status: 401 })
    }

    setAuthToken(data.accessToken)
    if (sessionRefreshedHandler) {
      sessionRefreshedHandler(data)
    }
    return data
  })()

  try {
    return await refreshPromise
  } finally {
    refreshPromise = null
  }
}

function normalizeFieldErrors(rawFieldErrors) {
  if (!rawFieldErrors) {
    return null
  }

  if (Array.isArray(rawFieldErrors)) {
    const mapped = {}
    rawFieldErrors.forEach((item) => {
      if (item?.field && item?.message && !mapped[item.field]) {
        mapped[item.field] = item.message
      }
    })
    return Object.keys(mapped).length > 0 ? mapped : null
  }

  if (typeof rawFieldErrors === 'object') {
    return Object.keys(rawFieldErrors).length > 0 ? rawFieldErrors : null
  }

  return null
}

/**
 * Sends an HTTP request to the configured backend API and returns parsed JSON data.
 * Automatically attempts a single-flight silent refresh on 401 and retries once.
 */
export async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    params,
    headers = {},
    skipAuth = false,
    _isRetry = false,
  } = {},
) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const baseUrl = getApiBaseUrl()
  const endpoint = buildUrl(normalizedPath, params)
  const token = skipAuth ? null : getAuthToken()
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  const requestHeaders = {
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  }

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(endpoint, {
      method,
      headers: requestHeaders,
      credentials: 'include',
      body:
        body === undefined
          ? undefined
          : isFormData
            ? body
            : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      `Unable to reach the server (${baseUrl}). Check that the backend is running and CORS allows this origin.`,
      { isNetworkError: true },
    )
  }

  if (
    response.status === 401 &&
    !skipAuth &&
    !_isRetry &&
    !AUTH_NO_REFRESH_PATHS.has(normalizedPath)
  ) {
    try {
      await performRefreshToken()
      return apiRequest(normalizedPath, {
        method,
        body,
        params,
        headers,
        skipAuth,
        _isRetry: true,
      })
    } catch {
      clearAuthStorage()
      if (unauthorizedHandler) {
        unauthorizedHandler()
      }
      throw new ApiError('Session expired. Please sign in again.', {
        status: 401,
      })
    }
  }

  if (response.status === 204) {
    return null
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const fieldErrors = normalizeFieldErrors(data.fieldErrors)

    throw new ApiError(data.message || data.error || 'Request failed.', {
      status: response.status,
      fieldErrors,
      details: data,
    })
  }

  return data
}
