import { DashboardLayout } from '../../components/layout/DashboardLayout'
import { useAuth } from '../../hooks/useAuth'
import './DashboardPage.css'

/**
 * Authenticated landing page for NPS Studio.
 */
export function DashboardPage() {
  const { currentUser, signOut } = useAuth()

  return (
    <DashboardLayout user={currentUser} onSignOut={signOut}>
      <section className="dashboard-welcome-card" aria-label="Session overview">
        <h1 className="dashboard-welcome-title">
          Welcome, {currentUser?.name}
        </h1>
        <p className="dashboard-welcome-meta">
          Signed in as <strong>{currentUser?.email}</strong> (
          {currentUser?.roleLabel})
        </p>
      </section>
    </DashboardLayout>
  )
}
