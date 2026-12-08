import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ADMIN_NAV_GROUPS } from '../../config/navigation'
import { useAuth } from '../../hooks/useAuth'
import { BrandLogo } from '../common/BrandLogo'
import { NavIcon } from '../common/NavIcon'
import './AdminLayout.css'

/**
 * Primary authenticated application shell with sidebar navigation and content outlet.
 */
export function AdminLayout() {
  const navigate = useNavigate()
  const { currentUser, signOut } = useAuth()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMobileMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMobileMenuOpen])

  const closeMobileMenu = () => setIsMobileMenuOpen(false)

  const handleSignOut = () => {
    setIsMobileMenuOpen(false)
    signOut()
    navigate('/signin', { replace: true })
  }

  return (
    <div className="admin-shell">
      <header className="admin-mobile-bar">
        <button
          type="button"
          className="admin-menu-button"
          onClick={() => setIsMobileMenuOpen((prev) => !prev)}
          aria-expanded={isMobileMenuOpen}
          aria-controls="admin-sidebar"
          aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          <NavIcon name={isMobileMenuOpen ? 'close' : 'menu'} />
        </button>
        <BrandLogo compact />
      </header>

      {isMobileMenuOpen ? (
        <div
          className="admin-backdrop"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      ) : null}

      <aside
        id="admin-sidebar"
        className={
          isMobileMenuOpen
            ? 'admin-sidebar admin-sidebar--open'
            : 'admin-sidebar'
        }
      >
        <div className="admin-sidebar-brand">
          <BrandLogo compact />
          <button
            type="button"
            className="admin-sidebar-close"
            onClick={closeMobileMenu}
            aria-label="Close navigation menu"
          >
            <NavIcon name="close" />
          </button>
        </div>

        <nav className="admin-nav" aria-label="Main navigation">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.id} className="admin-nav-group">
              <div className="admin-nav-heading">{group.label}</div>
              <ul className="admin-nav-list">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <NavLink
                      to={item.to}
                      end={Boolean(item.end)}
                      onClick={closeMobileMenu}
                      className={({ isActive }) =>
                        isActive
                          ? 'admin-nav-link admin-nav-link--active'
                          : 'admin-nav-link'
                      }
                    >
                      <NavIcon name={item.icon} className="admin-nav-icon" />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          {currentUser ? (
            <div className="admin-user-summary">
              <span className="admin-user-name">{currentUser.name}</span>
              <span className="admin-user-role">{currentUser.roleLabel}</span>
            </div>
          ) : null}
          <button
            type="button"
            className="admin-signout-button"
            onClick={handleSignOut}
          >
            <NavIcon name="signout" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-main-inner">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
