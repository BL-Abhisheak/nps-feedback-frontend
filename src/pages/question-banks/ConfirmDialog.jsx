import { useEffect } from 'react'

function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  confirmTone = 'primary',
  loading = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onCancel()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [loading, onCancel])

  const confirmClass =
    confirmTone === 'danger'
      ? 'qb-btn qb-btn-danger'
      : 'qb-btn qb-btn-primary'

  return (
    <div
      className="qb-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="qb-modal qb-modal--compact">
        <div className="qb-modal-header">
          <h2 id="confirm-dialog-title">{title}</h2>

          <button
            type="button"
            className="qb-modal-close"
            onClick={onCancel}
            disabled={loading}
            aria-label="Close confirmation dialog"
          >
            ×
          </button>
        </div>

        <p className="qb-confirm-message">{message}</p>

        {error ? (
          <p className="qb-error-message" role="alert">
            {error}
          </p>
        ) : null}

        <div className="qb-modal-actions">
          <button
            type="button"
            className="qb-btn qb-btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="button"
            className={confirmClass}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ConfirmDialog
