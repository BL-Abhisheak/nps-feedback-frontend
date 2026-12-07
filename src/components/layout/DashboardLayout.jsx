import { BrandLogo } from '../common/BrandLogo'
import './DashboardLayout.css'

/**
 * Application shell with header bar for authenticated views.
 */
export function DashboardLayout({ user, onSignOut, children }) {
  return (
    <div className="dashboard-layout">
      <header className="dashboard-topbar">
        <BrandLogo />
        <div className="dashboard-user-actions">
          {user ? (
            <span className="dashboard-user-label">
              {user.name} ({user.roleLabel})
            </span>
          ) : null}
          <button
            type="button"
            className="signout-button"
            onClick={onSignOut}
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="dashboard-content">{children}</main>
    </div>
  )
}
