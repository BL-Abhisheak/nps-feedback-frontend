import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { BrandLogo } from '../common/BrandLogo'
import { NavIcon } from '../common/NavIcon'
import './Header.css'

/**
 * Persistent top application header fixed across all authenticated pages.
 */
export function Header({ isSidebarOpen, onToggleSidebar, onNavigateHome }) {
  const navigate = useNavigate()
  const { currentUser, signOut } = useAuth()

  const handleSignOut = () => {
    signOut()
    navigate('/signin', { replace: true })
  }

  return (
    <header className="app-header">
      <div className="app-header-left">
        <button
          type="button"
          className="app-header-menu-btn"
          onClick={onToggleSidebar}
          aria-expanded={isSidebarOpen}
          aria-controls="app-sidebar"
          aria-label={isSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          <NavIcon name={isSidebarOpen ? 'close' : 'menu'} />
        </button>

        <Link
          to="/"
          className="app-header-brand-link"
          onClick={onNavigateHome}
        >
          <BrandLogo compact />
        </Link>
      </div>

      <div className="app-header-right">
        {currentUser ? (
          <div className="app-header-user">
            <span className="app-header-user-name">{currentUser.name}</span>
            <span className="app-header-user-role">{currentUser.roleLabel}</span>
          </div>
        ) : null}

        <button
          type="button"
          className="app-header-signout"
          onClick={handleSignOut}
        >
          <NavIcon name="signout" />
          <span>Sign out</span>
        </button>
      </div>
    </header>
  )
}
