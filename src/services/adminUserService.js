import { apiRequest } from './apiClient'

/**
 * Fetches all SUPER_ADMIN and COE_ADMIN accounts (SUPER_ADMIN only).
 */
export async function fetchAdminUsers() {
  const response = await apiRequest('/admin/users', { method: 'GET' })
  return Array.isArray(response?.data) ? response.data : []
}

/**
 * Creates a new SUPER_ADMIN or COE_ADMIN account (SUPER_ADMIN only).
 */
export async function createAdminUser(payload) {
  const response = await apiRequest('/admin/users', {
    method: 'POST',
    body: {
      name: payload.name.trim(),
      email: payload.email.trim(),
      password: payload.password,
      role: payload.role,
      coeId: payload.role === 'COE_ADMIN' ? Number(payload.coeId) : null,
    },
  })
  return response?.data ?? response
}

/**
 * Updates an existing admin user (SUPER_ADMIN only).
 */
export async function updateAdminUser(userId, payload) {
  const body = {
    name: payload.name.trim(),
    email: payload.email.trim(),
    role: payload.role,
    coeId: payload.role === 'COE_ADMIN' ? Number(payload.coeId) : null,
    isActive: Boolean(payload.isActive),
  }
  if (payload.password) {
    body.password = payload.password
  }

  const response = await apiRequest(`/admin/users/${userId}`, {
    method: 'PUT',
    body,
  })
  return response?.data ?? response
}

/**
 * Soft-deactivates an admin user and revokes active sessions (SUPER_ADMIN only).
 */
export async function deactivateAdminUser(userId) {
  const response = await apiRequest(`/admin/users/${userId}/deactivate`, {
    method: 'PATCH',
  })
  return response?.data ?? response
}
