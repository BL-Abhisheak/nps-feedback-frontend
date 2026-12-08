import { useCallback, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Header } from '../components/Header/Header'
import { Sidebar } from '../components/Sidebar/Sidebar'
import './MainLayout.css'

/**
 * Shared authenticated application shell with fixed Header, fixed Sidebar,
 * and independently scrollable main content rendered via React Router Outlet.
 */
export function MainLayout() {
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

  const closeMobileMenu = useCallback(() => {
    setIsMobileMenuOpen(false)
  }, [])

  const toggleMobileMenu = useCallback(() => {
    setIsMobileMenuOpen((prev) => !prev)
  }, [])

  return (
    <div className="main-layout">
      <Header
        isSidebarOpen={isMobileMenuOpen}
        onToggleSidebar={toggleMobileMenu}
        onNavigateHome={closeMobileMenu}
      />

      {isMobileMenuOpen ? (
        <div
          className="main-layout-backdrop"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      ) : null}

      <div className="main-layout-body">
        <Sidebar isOpen={isMobileMenuOpen} onClose={closeMobileMenu} />

        <main className="main-layout-content">
          <div className="main-layout-inner">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
