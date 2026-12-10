import { useCallback, useMemo, useState } from 'react'
import { logoutAdmin } from '../services/authService'
import {
  clearAuthStorage,
  getStoredUser,
  setAuthToken,
  setStoredUser,
} from '../utils/storage'
import { AuthContext } from './authContext'

function formatRoleLabel(role, fallbackLabel) {
  if (fallbackLabel) return fallbackLabel
  if (role === 'SUPER_ADMIN') return 'Super Admin'
  if (role === 'COE_ADMIN') return 'CoE Admin'
  return role || 'Authenticated User'
}

/**
 * Provides authentication state and sign-in/sign-out actions across the app.
 */
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => getStoredUser())

  const signIn = useCallback((user) => {
    if (user?.token) {
      setAuthToken(user.token)
    }
    const sanitizedUser = {
      userId: user.userId ?? null,
      email: user.email,
      name: user.name,
      role: user.role ?? null,
      coeId: user.coeId ?? null,
      roleLabel: formatRoleLabel(user.role, user.roleLabel),
    }
    setStoredUser(sanitizedUser)
    setCurrentUser(sanitizedUser)
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logoutAdmin()
    } catch {
      // Clear local session even if backend logout fails
    } finally {
      clearAuthStorage()
      setCurrentUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      currentUser,
      isAuthenticated: Boolean(currentUser),
      signIn,
      signOut,
    }),
    [currentUser, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
