import { useCallback, useEffect, useMemo, useState } from 'react'
import { IS_DEV_AUTH_BYPASS } from '../config/env'
import { registerAuthHandlers } from '../services/apiClient'
import {
  fetchCurrentUser,
  logoutAdmin,
  refreshSession,
} from '../services/authService'
import {
  clearAuthStorage,
  hasActiveSession,
  setActiveSession,
  setAuthToken,
  setStoredUser,
} from '../utils/storage'
import { AuthContext } from './authContext'

let initialSessionPromise = null

function formatRoleLabel(role, fallbackLabel) {
  if (fallbackLabel) return fallbackLabel
  if (role === 'SUPER_ADMIN') return 'Super Admin'
  if (role === 'SURVEY_ADMIN') return 'Survey Admin'
  if (role === 'COE_ADMIN') return 'CoE Admin'
  return role || 'Authenticated User'
}

function normalizeUser(user) {
  if (!user) return null
  return {
    userId: user.userId ?? null,
    email: user.email,
    name: user.name,
    role: user.role ?? null,
    coeId: user.coeId ?? null,
    roleLabel: formatRoleLabel(user.role, user.roleLabel),
  }
}

async function restoreSessionOnce() {
  if (!initialSessionPromise) {
    initialSessionPromise = (async () => {
      const authResult = await refreshSession()
      if (authResult?.accessToken) {
        setAuthToken(authResult.accessToken)
      }
      const userData = authResult?.user ?? (await fetchCurrentUser())
      return normalizeUser(userData)
    })()
  }

  return initialSessionPromise
}

/**
 * Provides authentication state, in-memory token management, silent refresh, and sign-out.
 */
export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [isInitializing, setIsInitializing] = useState(
    () => !IS_DEV_AUTH_BYPASS && hasActiveSession(),
  )

  const applyAuthenticatedUser = useCallback((user) => {
    if (user?.token) {
      setAuthToken(user.token)
    }
    const sanitizedUser = normalizeUser(user)
    setStoredUser(sanitizedUser)
    setCurrentUser(sanitizedUser)
    return sanitizedUser
  }, [])

  const signIn = useCallback(
    (user) => {
      initialSessionPromise = null
      setActiveSession(true)
      applyAuthenticatedUser(user)
      setIsInitializing(false)
    },
    [applyAuthenticatedUser],
  )

  const signOut = useCallback(async () => {
    initialSessionPromise = null
    try {
      await logoutAdmin()
    } catch {
      // Clear local in-memory session even if backend logout fails
    } finally {
      clearAuthStorage()
      setCurrentUser(null)
    }
  }, [])

  useEffect(() => {
    registerAuthHandlers({
      onUnauthorized: () => {
        initialSessionPromise = null
        clearAuthStorage()
        setCurrentUser(null)
      },
      onSessionRefreshed: (refreshResult) => {
        if (refreshResult?.user) {
          const sanitizedUser = normalizeUser(refreshResult.user)
          setStoredUser(sanitizedUser)
          setCurrentUser(sanitizedUser)
        }
      },
    })

    return () => {
      registerAuthHandlers({})
    }
  }, [])

  useEffect(() => {
    if (IS_DEV_AUTH_BYPASS || !hasActiveSession()) {
      setIsInitializing(false)
      return
    }

    let isMounted = true

    restoreSessionOnce()
      .then((restoredUser) => {
        if (!isMounted) return
        if (restoredUser) {
          setStoredUser(restoredUser)
          setCurrentUser(restoredUser)
        } else {
          clearAuthStorage()
          setCurrentUser(null)
        }
      })
      .catch(() => {
        if (!isMounted) return
        clearAuthStorage()
        setCurrentUser(null)
      })
      .finally(() => {
        if (isMounted) {
          setIsInitializing(false)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  const value = useMemo(
    () => ({
      currentUser,
      isAuthenticated: Boolean(currentUser),
      isInitializing,
      signIn,
      signOut,
    }),
    [currentUser, isInitializing, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
