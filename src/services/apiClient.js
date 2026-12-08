import { API_BASE_URL } from '../config/env'
import { getAuthToken } from '../utils/storage'

/**
 * Error raised for failed API calls with HTTP status metadata.
 */
export class ApiError extends Error {
  constructor(message, { status = null, isNetworkError = false, details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.isNetworkError = isNetworkError
    this.details = details
  }
}

function buildUrl(path, params) {
  const baseUrl = `${API_BASE_URL}${path}`
  if (!params) {
    return baseUrl
  }

  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value))
    }
  })

  const query = searchParams.toString()
  return query ? `${baseUrl}?${query}` : baseUrl
}

/**
 * Sends an HTTP request to the backend API and returns parsed JSON data.
 */
export async function apiRequest(
  path,
  { method = 'GET', body, params, headers = {} } = {},
) {
  const endpoint = buildUrl(path, params)
  const token = getAuthToken()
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
      'Unable to reach the server. Check that your backend is running and VITE_API_BASE_URL is configured.',
      { isNetworkError: true },
    )
  }

  if (response.status === 204) {
    return null
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new ApiError(data.message || data.error || 'Request failed.', {
      status: response.status,
      details: data,
    })
  }

  return data
}
