import { getApiBaseUrl } from '../config/env'
import { getAuthToken } from '../utils/storage'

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

/**
 * Sends an HTTP request to the configured backend API and returns parsed JSON data.
 */
export async function apiRequest(
  path,
  { method = 'GET', body, params, headers = {}, skipAuth = false } = {},
) {
  const baseUrl = getApiBaseUrl()
  const endpoint = buildUrl(path, params)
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

  if (response.status === 204) {
    return null
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    const fieldErrors =
      data.fieldErrors &&
      typeof data.fieldErrors === 'object' &&
      !Array.isArray(data.fieldErrors)
        ? data.fieldErrors
        : null

    throw new ApiError(data.message || data.error || 'Request failed.', {
      status: response.status,
      fieldErrors,
      details: data,
    })
  }

  return data
}
