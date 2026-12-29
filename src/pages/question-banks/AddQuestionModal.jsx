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
  const [gridRows, setGridRows] = useState(
    initialQuestion?.gridRows?.join(', ') ?? '',
  )
  const [min, setMin] = useState(String(initialQuestion?.min ?? 0))
  const [max, setMax] = useState(String(initialQuestion?.max ?? 10))
  const [minLabel, setMinLabel] = useState(initialQuestion?.minLabel ?? '')
  const [maxLabel, setMaxLabel] = useState(initialQuestion?.maxLabel ?? '')
  const [nps, setNps] = useState(Boolean(initialQuestion?.nps))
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

    if (!/^[A-Z][A-Z0-9_]{1,49}$/.test(code.trim().toUpperCase())) {
      setError(
        'Code must start with a letter and use only letters, numbers or _ (2-50 characters).',
      )
      return
    }

    const splitList = (value) =>
      value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)

    const isScale = type === 'Linear scale'
    const isGrid = type === 'Multiple-choice grid'
    const needsOptions = OPTION_REQUIRED_TYPES.has(type) && !isScale
    const parsedOptions = needsOptions ? splitList(options) : []
    const parsedRows = isGrid ? splitList(gridRows) : []

    if (needsOptions && parsedOptions.length < 2) {
      setError(`Please enter at least two ${isGrid ? 'columns' : 'options'}.`)
      return
    }

    if (isGrid && parsedRows.length === 0) {
      setError('Please enter at least one grid row.')
      return
    }

    if (isScale) {
      const low = Number(min)
      const high = Number(max)
      if (
        !Number.isInteger(low) ||
        !Number.isInteger(high) ||
        low < 0 ||
        high > 10 ||
        low >= high
      ) {
        setError('Scale must satisfy 0 <= min < max <= 10.')
        return
      }
      if (!nps && (!minLabel.trim() || !maxLabel.trim())) {
        setError('Both scale labels are required.')
        return
      }
    }

    const questionData = {
      bankId: bank.id,
      code: code.trim().toUpperCase(),
      question: questionText.trim(),
      type,
      options: parsedOptions,
      gridRows: parsedRows,
      rowCount: parsedRows.length,
      ...(isScale
        ? { min: Number(min), max: Number(max), minLabel, maxLabel, nps }
        : {}),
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

          {type === 'Linear scale' ? (
            <>
              <div className="qb-form-group">
                <label htmlFor="scaleMin">Minimum</label>
                <input
                  id="scaleMin"
                  type="number"
                  min="0"
                  max="10"
                  value={min}
                  onChange={(event) => setMin(event.target.value)}
                  disabled={isLocked || saving}
                />
              </div>
              <div className="qb-form-group">
                <label htmlFor="scaleMax">Maximum</label>
                <input
                  id="scaleMax"
                  type="number"
                  min="0"
                  max="10"
                  value={max}
                  onChange={(event) => setMax(event.target.value)}
                  disabled={isLocked || saving}
                />
              </div>
              <div className="qb-form-group">
                <label htmlFor="minLabel">Low-end label</label>
                <input
                  id="minLabel"
                  type="text"
                  maxLength={100}
                  value={minLabel}
                  onChange={(event) => setMinLabel(event.target.value)}
                  disabled={isLocked || saving}
                />
              </div>
              <div className="qb-form-group">
                <label htmlFor="maxLabel">High-end label</label>
                <input
                  id="maxLabel"
                  type="text"
                  maxLength={100}
                  value={maxLabel}
                  onChange={(event) => setMaxLabel(event.target.value)}
                  disabled={isLocked || saving}
                />
              </div>
              <div className="qb-form-group">
                <label>
                  <input
                    type="checkbox"
                    style={{ width: 'auto', height: 'auto' }}
                    checked={nps}
                    onChange={(event) => setNps(event.target.checked)}
                    disabled={isLocked || saving}
                  />{' '}
                  This is the NPS question
                </label>
                <small>For NPS, empty labels get default text.</small>
              </div>
            </>
          ) : null}

          {type === 'Multiple-choice grid' ? (
            <div className="qb-form-group">
              <label htmlFor="gridRows">Grid Rows</label>
              <input
                id="gridRows"
                type="text"
                placeholder="Row 1, Row 2"
                value={gridRows}
                onChange={(event) => setGridRows(event.target.value)}
                disabled={isLocked || saving}
              />
              <small>Enter row names separated by commas.</small>
            </div>
          ) : null}

          {OPTION_REQUIRED_TYPES.has(type) && type !== 'Linear scale' ? (
            <div className="qb-form-group">
              <label htmlFor="questionOptions">
                {type === 'Multiple-choice grid' ? 'Grid Columns' : 'Options'}
              </label>
              <input
                id="questionOptions"
                type="text"
                placeholder="Option 1, Option 2, Option 3"
                value={options}
                onChange={(event) => setOptions(event.target.value)}
                disabled={isLocked || saving}
              />
              <small>Enter at least two, separated by commas.</small>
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