import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { useAuth } from '../../hooks/useAuth'
import './DashboardPage.css'

const DASHBOARD_KPI_CARDS = [
  {
    id: 'open-waves',
    label: 'OPEN WAVES',
    value: '--',
    hint: 'Active survey waves will appear once wave APIs are connected.',
  },
  {
    id: 'weekly-responses',
    label: 'RESPONSES THIS WEEK',
    value: '--',
    hint: 'Weekly response totals update automatically from submissions.',
  },
  {
    id: 'latest-nps',
    label: 'LATEST NPS',
    value: '--',
    hint: 'Latest CoE NPS score appears after wave responses arrive.',
  },
  {
    id: 'awaiting-assignment',
    label: 'FORMS AWAITING LAB ASSIGNMENT',
    value: '--',
    hint: 'Assign forms from each form’s Lab assignment tab.',
  },
]

/**
 * Authenticated landing dashboard inside the admin shell.
 */
export function DashboardPage() {
  const { currentUser } = useAuth()

  const headerActions = (
    <>
      <Link
        to="/question-banks"
        className="page-action-button page-action-button--secondary"
      >
        Question banks
      </Link>
      <Link
        to="/survey-forms/create"
        className="page-action-button page-action-button--primary"
      >
        Create survey form
      </Link>
    </>
  )

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Signed in as ${currentUser?.name} (${currentUser?.roleLabel})`}
        actions={headerActions}
      />

      <section className="dashboard-kpi-grid" aria-label="Key metrics">
        {DASHBOARD_KPI_CARDS.map((card) => (
          <article key={card.id} className="dashboard-kpi-card">
            <span className="dashboard-kpi-label">{card.label}</span>
            <strong className="dashboard-kpi-value">{card.value}</strong>
            <p className="dashboard-kpi-hint">{card.hint}</p>
          </article>
        ))}
      </section>

      <section className="dashboard-panels-grid" aria-label="Wave trend and activity">
        <article className="dashboard-panel">
          <div className="dashboard-panel-header">
            <h2 className="dashboard-panel-title">NPS by wave</h2>
          </div>
          <div className="dashboard-panel-empty">
            <p>Wave NPS trend chart will display here once analytics data is connected.</p>
          </div>
        </article>

        <article className="dashboard-panel">
          <div className="dashboard-panel-header">
            <h2 className="dashboard-panel-title">Recent activity</h2>
          </div>
          <div className="dashboard-panel-empty">
            <p>Wave releases, holds, and reminder notices will appear here.</p>
          </div>
        </article>
      </section>
    </>
  )
}
