import { useEffect, useState } from 'react'

function AddQuestionModal({ bank, onClose, onSubmit }) {
  const [code, setCode] = useState('')
  const [question, setQuestion] = useState('')
  const [type, setType] = useState('Paragraph')
  const [options, setOptions] = useState('')
  const [rowCount, setRowCount] = useState('1')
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

    if (!code.trim() || !question.trim()) {
      setError('Question code and question are required.')
      return
    }

    const parsedOptions =
      options.trim() && type !== 'Paragraph' && type !== 'Email'
        ? options
            .split(',')
            .map((option) => option.trim())
            .filter(Boolean)
        : []

    if (
      type !== 'Paragraph' &&
      type !== 'Email' &&
      parsedOptions.length === 0
    ) {
      setError('Please enter at least one option.')
      return
    }

    if (
      type === 'Multiple-choice grid' &&
      Number(rowCount) < 1
    ) {
      setError('Grid must have at least one row.')
      return
    }

    const questionData = {
      bankId: bank.id,
      code: code.trim().toUpperCase(),
      question: question.trim(),
      type,
      options: parsedOptions,
      rowCount: type === 'Multiple-choice grid' ? Number(rowCount) : 0,
      inForms: 0,
    }

    try {
      setSaving(true)
      setError('')

      await onSubmit(questionData)
    } catch (err) {
      setError(err.message || 'Failed to add question.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="qb-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-question-modal-title"
    >
      <div className="qb-modal">
        <div className="qb-modal-header">
          <h2 id="add-question-modal-title">Add Question</h2>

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
          Add a feedback question to {bank.name}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="qb-form-group">
            <label htmlFor="questionCode">Question Code</label>

            <input
              id="questionCode"
              type="text"
              placeholder="Q_FEEDBACK"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
            />
          </div>

          <div className="qb-form-group">
            <label htmlFor="questionText">Question</label>

            <textarea
              id="questionText"
              rows="3"
              placeholder="Enter your feedback question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              required
            />
          </div>

          <div className="qb-form-group">
            <label htmlFor="questionType">Question Type</label>

            <select
              id="questionType"
              value={type}
              onChange={(event) => {
                setType(event.target.value)
                setOptions('')
                setError('')
              }}
            >
              <option value="Email">Email</option>
              <option value="Paragraph">Paragraph</option>
              <option value="Linear scale">Linear scale</option>
              <option value="Multiple choice">Multiple choice</option>
              <option value="Dropdown">Dropdown</option>
              <option value="Multiple-choice grid">
                Multiple-choice grid
              </option>
            </select>
          </div>

          {type !== 'Paragraph' && type !== 'Email' ? (
            <div className="qb-form-group">
              <label htmlFor="questionOptions">Options</label>

              <input
                id="questionOptions"
                type="text"
                placeholder="Option 1, Option 2, Option 3"
                value={options}
                onChange={(event) => setOptions(event.target.value)}
              />

              <small>Enter options separated by commas.</small>
            </div>
          ) : null}

          {type === 'Multiple-choice grid' ? (
            <div className="qb-form-group">
              <label htmlFor="rowCount">Number of Grid Rows</label>

              <input
                id="rowCount"
                type="number"
                min="1"
                value={rowCount}
                onChange={(event) => setRowCount(event.target.value)}
              />
            </div>
          ) : null}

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
              {saving ? 'Saving...' : 'Save Question'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddQuestionModal
