export const LOCAL_API_BASE_URL = 'http://localhost:8080'
export const RENDER_API_BASE_URL = 'https://nps-feedback-backend.onrender.com'

function normalizeBaseUrl(url) {
  return (url || '').trim().replace(/\/$/, '')
}

export function getApiBaseUrl() {
  const configured = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL)
  if (configured) {
    return configured
  }

  return RENDER_API_BASE_URL
}

export const API_BASE_URL = getApiBaseUrl()

export const IS_DEV_AUTH_BYPASS =
  import.meta.env.DEV && import.meta.env.VITE_DEV_BYPASS_AUTH === 'true'

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'nps_auth_token',
  AUTH_USER: 'nps_auth_user',
}
