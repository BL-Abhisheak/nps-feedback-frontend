import { API_BASE_URL } from '../config/env'
import { getAuthToken } from '../utils/storage'

/**
 * Sends an HTTP request to the backend API and returns parsed JSON data.
 */
export async function apiRequest(path, { method = 'GET', body, headers = {} } = {}) {
  const endpoint = `${API_BASE_URL}${path}`
  const token = getAuthToken()

  const requestHeaders = {
    'Content-Type': 'application/json',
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
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(
      'Unable to reach the server. Check that your backend is running and VITE_API_BASE_URL is configured.',
    )
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(data.message || data.error || 'Request failed.')
  }

  return data
}
