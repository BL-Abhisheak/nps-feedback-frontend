export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(
  /\/$/,
  '',
)

export const IS_DEV_AUTH_BYPASS =
  import.meta.env.DEV && import.meta.env.VITE_DEV_BYPASS_AUTH === 'true'

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'nps_auth_token',
  AUTH_USER: 'nps_auth_user',
}
