export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(
  /\/$/,
  '',
)

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'nps_auth_token',
  AUTH_USER: 'nps_auth_user',
}
