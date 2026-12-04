const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

/**
 * Authenticates a user against the backend login endpoint.
 * Update the endpoint path or payload keys here to match your backend API.
 */
export async function loginWithEmail({ email, password }) {
  const endpoint = `${API_BASE_URL}/auth/login`

  let response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    })
  } catch {
    throw new Error(
      'Unable to reach the server. Check that your backend is running and VITE_API_BASE_URL is configured.',
    )
  }

  const data = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      data.message || data.error || 'Invalid email or password.',
    )
  }

  return data
}
