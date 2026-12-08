
import { useState } from 'react'

function AddQuestionModal({ bank, onClose, onSubmit }) {
  const [code, setCode] = useState('')
  const [question, setQuestion] = useState('')
  const [type, setType] = useState('Paragraph')
  const [options, setOptions] = useState('')
  const [rowCount, setRowCount] = useState('1')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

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
      rowCount:
        type === 'Multiple-choice grid'
          ? Number(rowCount)
          : 0,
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
    <div className="modal-overlay">
      <div className="question-modal">

        <div className="modal-header">
          <h2>Add Question</h2>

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
          Add a feedback question to {bank.name}
        </p>

        <form onSubmit={handleSubmit}>

          <div className="form-group">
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

          <div className="form-group">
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

          <div className="form-group">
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

          {type !== 'Paragraph' && type !== 'Email' && (
            <div className="form-group">
              <label htmlFor="questionOptions">Options</label>

              <input
                id="questionOptions"
                type="text"
                placeholder="Option 1, Option 2, Option 3"
                value={options}
                onChange={(event) => setOptions(event.target.value)}
              />

              <small>
                Enter options separated by commas.
              </small>
            </div>
          )}

          {type === 'Multiple-choice grid' && (
            <div className="form-group">
              <label htmlFor="rowCount">Number of Grid Rows</label>

              <input
                id="rowCount"
                type="number"
                min="1"
                value={rowCount}
                onChange={(event) => setRowCount(event.target.value)}
              />
            </div>
          )}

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
              {saving ? 'Saving...' : 'Save Question'}
            </button>

          </div>

        </form>

      </div>
    </div>
  )
}

export default AddQuestionModal
