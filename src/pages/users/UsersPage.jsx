import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { useAuth } from '../../hooks/useAuth'
import {
  createAdminUser,
  deactivateAdminUser,
  fetchAdminUsers,
  updateAdminUser,
} from '../../services/adminUserService'
import { AdminUserModal } from './AdminUserModal'
import './UsersPage.css'

function formatRoleBadge(role) {
  if (role === 'SUPER_ADMIN') return 'Super Admin'
  if (role === 'SURVEY_ADMIN') return 'Survey Admin'
  return 'CoE Admin'
}

/**
 * Super Admin page for listing, adding, editing, and deactivating admin users (AUTH-FE-05).
 */
export function UsersPage() {
  const { currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [modalState, setModalState] = useState({ open: false, user: null })
  const [deactivateTarget, setDeactivateTarget] = useState(null)
  const [deactivating, setDeactivating] = useState(false)
  const [deactivateError, setDeactivateError] = useState('')

  const loadUsers = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const list = await fetchAdminUsers()
      setUsers(list)
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load admin users.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  async function handleSaveUser(formPayload) {
    if (modalState.user) {
      const updated = await updateAdminUser(modalState.user.userId, formPayload)
      setUsers((prev) =>
        prev.map((item) =>
          item.userId === updated.userId ? updated : item,
        ),
      )
      setStatusMessage(`Updated admin "${updated.name}".`)
    } else {
      const created = await createAdminUser(formPayload)
      setUsers((prev) => [...prev, created])
      setStatusMessage(`Created admin "${created.name}".`)
    }
    setModalState({ open: false, user: null })
  }

  async function handleConfirmDeactivate() {
    if (!deactivateTarget) return
    setDeactivating(true)
    setDeactivateError('')
    try {
      const updated = await deactivateAdminUser(deactivateTarget.userId)
      setUsers((prev) =>
        prev.map((item) =>
          item.userId === updated.userId ? updated : item,
        ),
      )
      setStatusMessage(`Deactivated admin "${updated.name}".`)
      setDeactivateTarget(null)
    } catch (err) {
      setDeactivateError(
        err instanceof Error ? err.message : 'Failed to deactivate admin.',
      )
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Admin users"
        subtitle="Manage Super Admin, Survey Admin, and CoE Admin accounts for NPS Studio."
        actions={
          <button
            type="button"
            className="page-action-button page-action-button--primary"
            onClick={() => {
              setStatusMessage('')
              setModalState({ open: true, user: null })
            }}
          >
            + Add admin
          </button>
        }
      />

      {statusMessage ? (
        <div className="users-status-banner" role="status">
          <span>{statusMessage}</span>
          <button
            type="button"
            className="users-status-dismiss"
            onClick={() => setStatusMessage('')}
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <section className="survey-state-card" aria-busy="true">
          <p className="survey-state-text">Loading admin users...</p>
        </section>
      ) : loadError ? (
        <section className="survey-state-card" role="alert">
          <p className="survey-state-error">{loadError}</p>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={loadUsers}
          >
            Retry
          </button>
        </section>
      ) : users.length === 0 ? (
        <section className="survey-state-card">
          <p className="survey-state-text">No admin accounts found.</p>
        </section>
      ) : (
        <section className="users-table-card">
          <div className="users-table-scroll">
            <table className="users-table">
              <thead>
                <tr>
                  <th scope="col">NAME</th>
                  <th scope="col">EMAIL</th>
                  <th scope="col">ROLE</th>
                  <th scope="col">COE</th>
                  <th scope="col">STATUS</th>
                  <th scope="col" className="users-col-actions">
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf =
                    currentUser?.userId != null &&
                    String(user.userId) === String(currentUser.userId)

                  return (
                    <tr key={user.userId}>
                      <td className="users-cell-strong">
                        {user.name}
                        {isSelf ? (
                          <span className="users-self-tag">You</span>
                        ) : null}
                      </td>
                      <td>{user.email}</td>
                      <td>
                        <span
                          className={`users-role-pill ${
                            user.role === 'SUPER_ADMIN' || user.role === 'SURVEY_ADMIN'
                              ? 'users-role-pill--super'
                              : 'users-role-pill--coe'
                          }`}
                        >
                          {formatRoleBadge(user.role)}
                        </span>
                      </td>
                      <td>
                        {user.role !== 'COE_ADMIN' || user.coeId == null
                          ? 'Global'
                          : `CoE #${user.coeId}`}
                      </td>
                      <td>
                        <span
                          className={`users-status-pill ${
                            user.isActive
                              ? 'users-status-pill--active'
                              : 'users-status-pill--inactive'
                          }`}
                        >
                          {user.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="users-col-actions">
                        <div className="users-row-actions">
                          <button
                            type="button"
                            className="users-row-btn"
                            onClick={() => {
                              setStatusMessage('')
                              setModalState({ open: true, user })
                            }}
                          >
                            Edit
                          </button>
                          {user.isActive ? (
                            <button
                              type="button"
                              className="users-row-btn users-row-btn--danger"
                              disabled={isSelf}
                              title={
                                isSelf
                                  ? 'You cannot deactivate your own account'
                                  : 'Deactivate admin account'
                              }
                              onClick={() => {
                                setDeactivateError('')
                                setDeactivateTarget(user)
                              }}
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="users-row-btn"
                              title="Reactivate admin account"
                              onClick={async () => {
                                setStatusMessage('')
                                try {
                                  await updateAdminUser(user.userId, {
                                    name: user.name,
                                    email: user.email,
                                    role: user.role,
                                    coeId: user.coeId,
                                    isActive: true,
                                  })
                                  setStatusMessage(`Activated ${user.name}'s account.`)
                                  await loadUsers()
                                } catch (err) {
                                  setStatusMessage(
                                    err?.message || `Failed to activate ${user.name}.`,
                                  )
                                }
                              }}
                            >
                              Activate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section
        className="users-table-card"
        style={{ marginTop: '16px', padding: '16px 20px' }}
        aria-label="Role and module permissions"
      >
        <h2 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
          Role &amp; module access control (RBAC)
        </h2>
        <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#475569' }}>
          Permissions enforced across routes and API endpoints by assigned role.
        </p>
        <div className="users-table-scroll">
          <table className="users-table">
            <thead>
              <tr>
                <th scope="col">ROLE</th>
                <th scope="col">SCOPE</th>
                <th scope="col">MODULE ACCESS</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="users-cell-strong">Super Admin</td>
                <td>System-level</td>
                <td>Admin User Management (`/users`), role assignment, activate/deactivate accounts</td>
              </tr>
              <tr>
                <td className="users-cell-strong">Survey Admin</td>
                <td>Global (all CoEs &amp; batches)</td>
                <td>Survey creation, Question banks, CoE &amp; lab assignment, Wave scheduling &amp; reminders, Reports, Compare waves</td>
              </tr>
              <tr>
                <td className="users-cell-strong">CoE Admin</td>
                <td>Scoped to assigned CoE</td>
                <td>View CoE surveys, manage CoE question banks, monitor wave progress, Reports &amp; Compare waves</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {modalState.open ? (
        <AdminUserModal
          user={modalState.user}
          currentUserId={currentUser?.userId ?? null}
          onClose={() => setModalState({ open: false, user: null })}
          onSubmit={handleSaveUser}
        />
      ) : null}

      {deactivateTarget ? (
        <div
          className="users-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deactivate-dialog-title"
        >
          <div className="users-modal users-modal--compact">
            <div className="users-modal-header">
              <h2 id="deactivate-dialog-title">Deactivate admin user</h2>
              <button
                type="button"
                className="users-modal-close"
                onClick={() => setDeactivateTarget(null)}
                disabled={deactivating}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>
            <p className="users-confirm-copy">
              Deactivate <strong>{deactivateTarget.name}</strong> (
              {deactivateTarget.email})? They will no longer be able to sign in
              and all active sessions will be revoked.
            </p>
            {deactivateError ? (
              <p className="users-error-banner" role="alert">
                {deactivateError}
              </p>
            ) : null}
            <div className="users-modal-actions">
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={() => setDeactivateTarget(null)}
                disabled={deactivating}
              >
                Cancel
              </button>
              <button
                type="button"
                className="users-danger-btn"
                onClick={handleConfirmDeactivate}
                disabled={deactivating}
              >
                {deactivating ? 'Deactivating...' : 'Deactivate'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
