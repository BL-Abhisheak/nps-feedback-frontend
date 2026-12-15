import { STORAGE_KEYS } from '../config/env'

const SESSION_ACTIVE_KEY = 'nps_session_active'

let inMemoryAuthToken = null
let inMemoryUser = null

function removeLocalStorageKey(key) {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

export function hasActiveSession() {
  try {
    return sessionStorage.getItem(SESSION_ACTIVE_KEY) === '1'
  } catch {
    return false
  }
}

export function setActiveSession(isActive) {
  try {
    if (isActive) {
      sessionStorage.setItem(SESSION_ACTIVE_KEY, '1')
    } else {
      sessionStorage.removeItem(SESSION_ACTIVE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

export function getAuthToken() {
  return inMemoryAuthToken
}

export function setAuthToken(token) {
  inMemoryAuthToken = token || null
  removeLocalStorageKey(STORAGE_KEYS.AUTH_TOKEN)
}

export function getStoredUser() {
  return inMemoryUser
}

export function setStoredUser(user) {
  inMemoryUser = user || null
  removeLocalStorageKey(STORAGE_KEYS.AUTH_USER)
}

export function clearAuthStorage() {
  inMemoryAuthToken = null
  inMemoryUser = null
  setActiveSession(false)
  removeLocalStorageKey(STORAGE_KEYS.AUTH_TOKEN)
  removeLocalStorageKey(STORAGE_KEYS.AUTH_USER)
}
