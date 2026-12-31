import { useEffect, useState } from 'react'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function AdminUserModal({
  user = null,
  currentUserId = null,
  onClose,
  onSubmit,
}) {
  const isEditMode = Boolean(user)
  const isSelf =
    isEditMode &&
    currentUserId !== null &&
    String(user.userId) === String(currentUserId)

  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [role, setRole] = useState(user?.role ?? 'COE_ADMIN')
  const [coeId, setCoeId] = useState(
    user?.coeId !== null && user?.coeId !== undefined ? String(user.coeId) : '',
  )
  const [isActive, setIsActive] = useState(user?.isActive ?? true)
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose, saving])

  function handleRoleChange(nextRole) {
    setRole(nextRole)
    if (nextRole !== 'COE_ADMIN') {
      setCoeId('')
      setFieldErrors((prev) => ({ ...prev, coeId: '' }))
    }
  }

  function validate() {
    const errors = {}
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()

    if (!trimmedName) {
      errors.name = 'Name is required'
    } else if (trimmedName.length > 150) {
      errors.name = 'Name must be at most 150 characters'
    }

    if (!trimmedEmail) {
      errors.email = 'Email is required'
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Invalid email format'
    } else if (trimmedEmail.length > 255) {
      errors.email = 'Email must be at most 255 characters'
    }

    if (role === 'COE_ADMIN') {
      const parsedCoe = Number(coeId)
      if (!coeId.trim() || !Number.isInteger(parsedCoe) || parsedCoe <= 0) {
        errors.coeId = 'Valid CoE ID is required for CoE Admin'
      }
    }

    if (!isEditMode) {
      if (!password) {
        errors.password = 'Password is required'
      } else if (password.length < 8 || password.length > 100) {
        errors.password = 'Password must be between 8 and 100 characters'
      }
    } else if (password && (password.length < 8 || password.length > 100)) {
      errors.password = 'Password must be between 8 and 100 characters'
    }

    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const clientErrors = validate()
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      return
    }

    setFieldErrors({})
    setSaving(true)

    try {
      await onSubmit({
        name: name.trim(),
        email: email.trim(),
        role,
        coeId: role === 'COE_ADMIN' ? Number(coeId) : null,
        isActive,
        password: password || undefined,
      })
    } catch (err) {
      if (err?.status === 400 && err?.fieldErrors) {
        setFieldErrors(err.fieldErrors)
      }
      setError(
        err?.message ||
          (isEditMode
            ? 'Failed to update admin user.'
            : 'Failed to create admin user.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="users-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-user-modal-title"
    >
      <div className="users-modal">
        <div className="users-modal-header">
          <h2 id="admin-user-modal-title">
            {isEditMode ? 'Edit admin user' : 'Add admin user'}
          </h2>
          <button
            type="button"
            className="users-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="users-modal-form" noValidate>
          <div className="users-form-group">
            <label htmlFor="admin-user-name">Full name</label>
            <input
              id="admin-user-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: '' }))
                }
              }}
              placeholder="Anita Joshi"
              disabled={saving}
              required
            />
            {fieldErrors.name ? (
              <p className="users-field-error" role="alert">
                {fieldErrors.name}
              </p>
            ) : null}
          </div>

          <div className="users-form-group">
            <label htmlFor="admin-user-email">Email</label>
            <input
              id="admin-user-email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: '' }))
                }
              }}
              placeholder="coeadmin@nps.example.edu"
              disabled={saving}
              required
            />
            {fieldErrors.email ? (
              <p className="users-field-error" role="alert">
                {fieldErrors.email}
              </p>
            ) : null}
          </div>

          <div className="users-form-row">
            <div className="users-form-group">
              <label htmlFor="admin-user-role">Role</label>
              <select
                id="admin-user-role"
                value={role}
                onChange={(event) => handleRoleChange(event.target.value)}
                disabled={saving}
              >
                <option value="COE_ADMIN">CoE Admin</option>
                <option value="SURVEY_ADMIN">Survey Admin</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
            </div>

            <div className="users-form-group">
              <label htmlFor="admin-user-coe">CoE ID</label>
              <input
                id="admin-user-coe"
                type="number"
                min="1"
                value={role !== 'COE_ADMIN' ? '' : coeId}
                onChange={(event) => {
                  setCoeId(event.target.value)
                  if (fieldErrors.coeId) {
                    setFieldErrors((prev) => ({ ...prev, coeId: '' }))
                  }
                }}
                placeholder={role !== 'COE_ADMIN' ? 'Global (null)' : '101'}
                disabled={saving || role !== 'COE_ADMIN'}
              />
              {fieldErrors.coeId ? (
                <p className="users-field-error" role="alert">
                  {fieldErrors.coeId}
                </p>
              ) : null}
            </div>
          </div>

          <div className="users-form-group">
            <label htmlFor="admin-user-password">
              {isEditMode ? 'New password (optional)' : 'Password'}
            </label>
            <input
              id="admin-user-password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value)
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: '' }))
                }
              }}
              placeholder={
                isEditMode ? 'Leave blank to keep existing password' : '8–100 characters'
              }
              disabled={saving}
            />
            {fieldErrors.password ? (
              <p className="users-field-error" role="alert">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          {isEditMode ? (
            <label className="users-checkbox-row">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                disabled={saving || isSelf}
              />
              <span>
                Active account
                {isSelf ? ' (you cannot deactivate your own account)' : ''}
              </span>
            </label>
          ) : null}

          {error ? (
            <p className="users-error-banner" role="alert">
              {error}
            </p>
          ) : null}

          <div className="users-modal-actions">
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="page-action-button page-action-button--primary"
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : isEditMode
                  ? 'Save changes'
                  : 'Create admin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
