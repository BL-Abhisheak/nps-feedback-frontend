import { Link } from 'react-router-dom'
import { BrandLogo } from '../common/BrandLogo'
import { NavIcon } from '../common/NavIcon'
import './Header.css'

/**
 * Persistent top application header fixed across all authenticated pages.
 */
export function Header({ isSidebarOpen, onToggleSidebar, onNavigateHome }) {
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
    </header>
  )
}
