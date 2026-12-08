import { apiRequest } from './apiClient'

/**
 * Authenticates a user against the backend login endpoint.
 */
export async function loginWithEmail({ email, password }) {
  try {
    return await apiRequest('/auth/login', {
      method: 'POST',
      body: { email, password },
    })
  } catch (error) {
    if (error instanceof Error && error.message === 'Request failed.') {
      throw new Error('Invalid email or password.')
    }
    throw error
  }
}
