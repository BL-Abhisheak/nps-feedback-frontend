import { STORAGE_KEYS } from '../config/env'

let inMemoryAuthToken = null
let inMemoryUser = null

function removeLocalStorageKey(key) {
  try {
    localStorage.removeItem(key)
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
  removeLocalStorageKey(STORAGE_KEYS.AUTH_TOKEN)
  removeLocalStorageKey(STORAGE_KEYS.AUTH_USER)
}
