import { STORAGE_KEYS } from '../config/env'

function readStorage(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // Ignore storage write errors in restricted browser contexts.
  }
}

export function getAuthToken() {
  return readStorage(STORAGE_KEYS.AUTH_TOKEN)
}

export function setAuthToken(token) {
  writeStorage(STORAGE_KEYS.AUTH_TOKEN, token)
}

export function getStoredUser() {
  const raw = readStorage(STORAGE_KEYS.AUTH_USER)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function setStoredUser(user) {
  writeStorage(STORAGE_KEYS.AUTH_USER, user ? JSON.stringify(user) : null)
}

export function clearAuthStorage() {
  writeStorage(STORAGE_KEYS.AUTH_TOKEN, null)
  writeStorage(STORAGE_KEYS.AUTH_USER, null)
}
