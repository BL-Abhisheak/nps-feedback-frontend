import { useMemo } from 'react'
import { getPermissions } from '../utils/permissions'
import { useAuth } from './useAuth'

export function usePermissions() {
  const { currentUser } = useAuth()
  return useMemo(() => getPermissions(currentUser), [currentUser])
}
