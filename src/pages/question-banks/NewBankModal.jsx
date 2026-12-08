
import { useState } from 'react'

function NewBankModal({ onClose, onSubmit }) {
  const [bankName, setBankName] = useState('')
  const [semester, setSemester] = useState('Sem 1')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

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
      setError(err.message || 'Failed to create question bank.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay">
      <div className="question-modal">

        <div className="modal-header">
          <h2>Create New Bank</h2>

          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={saving}
          >
            ×
          </button>
        </div>

        <p className="modal-subtitle">
          Create a common feedback question bank for a semester.
        </p>

        <form onSubmit={handleSubmit}>

          <div className="form-group">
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

          <div className="form-group">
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

          {error && (
            <p className="error-message">{error}</p>
          )}

          <div className="modal-actions">

            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="primary-button"
              disabled={saving}
            >
              {saving ? 'Creating...' : 'Create Bank'}
            </button>

          </div>

        </form>

      </div>
    </div>
  )
}

export default NewBankModal
