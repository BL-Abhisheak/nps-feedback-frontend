import { apiRequest } from './apiClient'

/**
 * Authenticates an admin user against POST /auth/login.
 */
export async function loginWithEmail({ email, password }) {
  return apiRequest('/auth/login', {
    method: 'POST',
    skipAuth: true,
    body: {
      email: email.trim(),
      password,
    },
  })
}

/**
 * Revokes the current HttpOnly refresh token via POST /auth/logout.
 */
export async function logoutAdmin() {
  return apiRequest('/auth/logout', {
    method: 'POST',
    skipAuth: true,
  })
}
