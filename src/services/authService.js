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
 * Silently refreshes the access token using the HttpOnly refresh_token cookie.
 */
export async function refreshSession() {
  return apiRequest('/auth/refresh', {
    method: 'POST',
    skipAuth: true,
  })
}

/**
 * Fetches the currently authenticated admin profile using the in-memory Bearer token.
 */
export async function fetchCurrentUser() {
  return apiRequest('/auth/me', {
    method: 'GET',
  })
}

/**
 * Requests a single-use password reset link via POST /auth/forgot-password.
 */
export async function forgotPassword({ email }) {
  return apiRequest('/auth/forgot-password', {
    method: 'POST',
    skipAuth: true,
    body: {
      email: email.trim(),
    },
  })
}

/**
 * Resets an admin password using a one-time reset token via POST /auth/reset-password.
 */
export async function resetPassword({ token, newPassword }) {
  return apiRequest('/auth/reset-password', {
    method: 'POST',
    skipAuth: true,
    body: {
      token: token.trim(),
      newPassword,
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
