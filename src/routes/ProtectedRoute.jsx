import { Link, Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { usePermissions } from '../hooks/usePermissions'

/**
 * Restricts access to authenticated users (and optional allowedRoles),
 * waiting for silent refresh on boot and redirecting unauthenticated sessions.
 */
export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, isInitializing } = useAuth()
  const { hasRole, defaultRoute, isSuperAdmin } = usePermissions()

  if (isInitializing) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          minHeight: '100svh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-secondary)',
          fontSize: '14px',
        }}
      >
        Restoring session...
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/signin" replace />
  }

  if (allowedRoles && !hasRole(allowedRoles)) {
    return (
      <section className="survey-state-card" role="alert">
        <h2 style={{ margin: '0 0 8px', fontSize: '18px' }}>Access denied</h2>
        <p className="survey-state-text" style={{ margin: '0 0 16px' }}>
          You do not have permission to view this page.
        </p>
        <Link to={defaultRoute} className="survey-retry-button">
          {isSuperAdmin ? 'Back to Admin users' : 'Back to Dashboard'}
        </Link>
      </section>
    )
  }

  return children ?? <Outlet />
}
