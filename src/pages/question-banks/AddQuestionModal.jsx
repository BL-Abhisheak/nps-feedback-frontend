import { useEffect, useState } from 'react'
import { NavIcon } from '../../components/common/NavIcon'
import {
  OPTION_REQUIRED_TYPES,
  SUPPORTED_QUESTION_TYPES,
} from '../../services/questionBankService'

function AddQuestionModal({ bank, question: initialQuestion = null, onClose, onSubmit }) {
  const isEditMode = Boolean(initialQuestion)
  const isLocked = Boolean(initialQuestion?.isLocked)

  const [code, setCode] = useState(initialQuestion?.code ?? '')
  const [questionText, setQuestionText] = useState(initialQuestion?.question ?? '')
  const [type, setType] = useState(initialQuestion?.type ?? 'Paragraph')
  const [options, setOptions] = useState(
    initialQuestion?.options?.length ? initialQuestion.options.join(', ') : '',
  )
  const [rowCount, setRowCount] = useState(
    initialQuestion?.rowCount ? String(initialQuestion.rowCount) : '1',
  )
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

    if (isLocked) {
      return
    }

    if (!code.trim() || !questionText.trim()) {
      setError('Question code and question are required.')
      return
    }

    const requiresOptions = OPTION_REQUIRED_TYPES.has(type)
    const parsedOptions =
      options.trim() && requiresOptions
        ? options
            .split(',')
            .map((option) => option.trim())
            .filter(Boolean)
        : []

    if (requiresOptions && parsedOptions.length === 0) {
      setError('Please enter at least one option.')
      return
    }

    if (type === 'Multiple-choice grid' && Number(rowCount) < 1) {
      setError('Grid must have at least one row.')
      return
    }

    const questionData = {
      bankId: bank.id,
      code: code.trim().toUpperCase(),
      question: questionText.trim(),
      type,
      options: parsedOptions,
      rowCount: type === 'Multiple-choice grid' ? Number(rowCount) : 0,
    }

    try {
      setSaving(true)
      setError('')

      await onSubmit(questionData)
    } catch (err) {
      setError(
        err.message ||
          (isEditMode ? 'Failed to update question.' : 'Failed to add question.'),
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
      aria-labelledby="question-modal-title"
    >
      <div className="qb-modal">
        <div className="qb-modal-header">
          <h2 id="question-modal-title">
            {isLocked
              ? 'Question Details (Locked)'
              : isEditMode
                ? 'Edit Question'
                : 'Add Question'}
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
          {isLocked
            ? `Viewing locked question in ${bank.name}`
            : isEditMode
              ? `Update feedback question in ${bank.name}`
              : `Add a feedback question to ${bank.name}`}
        </p>

        {isLocked ? (
          <div className="qb-locked-banner" role="status">
            <NavIcon name="lock" className="qb-locked-banner-icon" />
            <span>
              This question is currently used in one or more feedback forms and
              cannot be modified.
            </span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className="qb-form-group">
            <label htmlFor="questionCode">Question Code</label>

            <input
              id="questionCode"
              type="text"
              placeholder="Q_FEEDBACK"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={isLocked || saving}
              readOnly={isLocked}
              required
            />
          </div>

          <div className="qb-form-group">
            <label htmlFor="questionText">Question</label>

            <textarea
              id="questionText"
              rows="3"
              placeholder="Enter your feedback question"
              value={questionText}
              onChange={(event) => setQuestionText(event.target.value)}
              disabled={isLocked || saving}
              readOnly={isLocked}
              required
            />
          </div>

          <div className="qb-form-group">
            <label htmlFor="questionType">Question Type</label>

            <select
              id="questionType"
              value={type}
              disabled={isLocked || saving}
              onChange={(event) => {
                setType(event.target.value)
                setOptions('')
                setError('')
              }}
            >
              {SUPPORTED_QUESTION_TYPES.map((supportedType) => (
                <option key={supportedType} value={supportedType}>
                  {supportedType}
                </option>
              ))}
            </select>
          </div>

          {OPTION_REQUIRED_TYPES.has(type) ? (
            <div className="qb-form-group">
              <label htmlFor="questionOptions">Options</label>

              <input
                id="questionOptions"
                type="text"
                placeholder="Option 1, Option 2, Option 3"
                value={options}
                onChange={(event) => setOptions(event.target.value)}
                disabled={isLocked || saving}
                readOnly={isLocked}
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
                disabled={isLocked || saving}
                readOnly={isLocked}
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
              {isLocked ? 'Close' : 'Cancel'}
            </button>

            {!isLocked ? (
              <button
                type="submit"
                className="qb-btn qb-btn-primary"
                disabled={saving}
              >
                {saving
                  ? 'Saving...'
                  : isEditMode
                    ? 'Save Changes'
                    : 'Save Question'}
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddQuestionModal
