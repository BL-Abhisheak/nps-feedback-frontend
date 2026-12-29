import { NavLink, useNavigate } from 'react-router-dom'
import { ADMIN_NAV_GROUPS } from '../../config/navigation'
import { useAuth } from '../../hooks/useAuth'
import { usePermissions } from '../../hooks/usePermissions'
import { NavIcon } from '../common/NavIcon'
import './Sidebar.css'

/**
 * Persistent left navigation sidebar fixed below the application header.
 */
export function Sidebar({ isOpen, onClose }) {
  const navigate = useNavigate()
  const { currentUser, isAuthenticated, signOut } = useAuth()
  const { hasRole, isCoeAdmin, userCoeId } = usePermissions()

  const handleAuthAction = async () => {
    onClose?.()
    if (isAuthenticated) {
      await signOut()
    }
    navigate('/signin', { replace: true })
  }

  const visibleGroups = ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => hasRole(item.allowedRoles)),
  })).filter((group) => group.items.length > 0)

  return (
    <aside
      id="app-sidebar"
      className={isOpen ? 'app-sidebar app-sidebar--open' : 'app-sidebar'}
      aria-label="Sidebar navigation"
    >
      <nav className="app-sidebar-nav" aria-label="Main navigation">
        {visibleGroups.map((group) => (
          <div key={group.id} className="app-sidebar-group">
            <div className="app-sidebar-heading">{group.label}</div>
            <ul className="app-sidebar-list">
              {group.items.map((item) => (
                <li key={item.id}>
                  <NavLink
                    to={item.to}
                    end={Boolean(item.end)}
                    onClick={onClose}
                    className={({ isActive }) =>
                      isActive
                        ? 'app-sidebar-link app-sidebar-link--active'
                        : 'app-sidebar-link'
                    }
                  >
                    <NavIcon name={item.icon} className="app-sidebar-icon" />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="app-sidebar-footer">
        {currentUser ? (
          <div className="app-sidebar-user">
            <span className="app-sidebar-user-name">{currentUser.name}</span>
            <span className="app-sidebar-user-role">
              {currentUser.roleLabel}
              {isCoeAdmin && userCoeId ? ` · CoE #${userCoeId}` : ''}
            </span>
          </div>
        ) : null}

        <button
          type="button"
          className="app-sidebar-auth-button"
          onClick={handleAuthAction}
        >
          <NavIcon name="signout" />
          <span>{isAuthenticated ? 'Sign out' : 'Sign in'}</span>
        </button>
      </div>
    </aside>
  )
}
