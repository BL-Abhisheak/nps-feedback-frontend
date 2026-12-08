import { useCallback, useMemo, useState } from 'react'
import {
  clearAuthStorage,
  getStoredUser,
  setAuthToken,
  setStoredUser,
} from '../utils/storage'
import { AuthContext } from './authContext'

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
      email: user.email,
      name: user.name,
      roleLabel: user.roleLabel,
    }
    setStoredUser(sanitizedUser)
    setCurrentUser(sanitizedUser)
  }, [])

  const signOut = useCallback(() => {
    clearAuthStorage()
    setCurrentUser(null)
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
