import { useEffect, useState } from 'react'

function NewBankModal({ bank = null, onClose, onSubmit }) {
  const isEditMode = Boolean(bank)
  const [bankName, setBankName] = useState(bank?.name ?? '')
  const [semester, setSemester] =  useState(bank?.semester ?? 'Sem 1')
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

  async function handleSubmit(event) {
    event.preventDefault()

    if (!bankName.trim()) {
      setError('Bank name is required.')
      return
    }

    try {
      setSaving(true)
      setError('')

      await onSubmit({
        name: bankName.trim(),
        semester,
      })
    } catch (err) {
      setError(
        err.message ||
          (isEditMode
            ? 'Failed to update question bank.'
            : 'Failed to create question bank.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="qb-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bank-modal-title"
    >
      <div className="qb-modal">
        <div className="qb-modal-header">
          <h2 id="bank-modal-title">
            {isEditMode ? 'Edit Question Bank' : 'Create New Bank'}
          </h2>

          <button
            type="button"
            className="qb-modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <p className="qb-modal-subtitle">
          {isEditMode
            ? 'Update the name or semester for this common question bank.'
            : 'Create a common feedback question bank for a semester.'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="qb-form-group">
            <label htmlFor="bankName">Bank Name</label>

            <input
              id="bankName"
              type="text"
              placeholder="Semester 7 common bank"
              value={bankName}
              onChange={(event) => setBankName(event.target.value)}
              required
            />
          </div>

          <div className="qb-form-group">
            <label htmlFor="semester">Semester</label>

            <select
              id="semester"
              value={semester}
              onChange={(event) => setSemester(event.target.value)}
              required
            >
              <option value="Sem 1">Semester 1</option>
              <option value="Sem 2">Semester 2</option>
              <option value="Sem 3">Semester 3</option>
              <option value="Sem 4">Semester 4</option>
              <option value="Sem 5">Semester 5</option>
              <option value="Sem 6">Semester 6</option>
              <option value="Sem 7">Semester 7</option>
              <option value="Sem 8">Semester 8</option>
            </select>
          </div>

          {error ? (
            <p className="qb-error-message" role="alert">
              {error}
            </p>
          ) : null}

          <div className="qb-modal-actions">
            <button
              type="button"
              className="qb-btn qb-btn-secondary"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="qb-btn qb-btn-primary"
              disabled={saving}
            >
              {saving
                ? isEditMode
                  ? 'Saving...'
                  : 'Creating...'
                : isEditMode
                  ? 'Save Changes'
                  : 'Create Bank'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default NewBankModal
