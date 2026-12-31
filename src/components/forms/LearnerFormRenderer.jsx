import { useId, useState } from 'react'
import './LearnerFormRenderer.css'

function buildScaleValues(scaleConfig) {
  const min = Number.isFinite(scaleConfig?.min) ? scaleConfig.min : 0
  const max = Number.isFinite(scaleConfig?.max) ? scaleConfig.max : 10
  if (max < min) return []
  return Array.from({ length: max - min + 1 }, (_, idx) => min + idx)
}

function getOptionKey(option, fallbackIndex) {
  return String(option?.optionId ?? option?.value ?? option?.label ?? fallbackIndex)
}

/**
 * Shared learner form renderer (LINK-FE-02).
 * Renders all 8 question types from the GET /forms/{id}/render payload.
 * When previewMode is true (FORM-FE-04), submit is disabled.
 */
export function LearnerFormRenderer({
  payload,
  waveLabel = '',
  labCode = '',
  learnerName = '',
  previewMode = false,
  compact = false,
  onSubmit,
}) {
  const instanceId = useId()
  const [answers, setAnswers] = useState({})

  if (!payload) {
    return null
  }

  const questions = Array.isArray(payload.questions) ? payload.questions : []
  const metaItems = [
    payload.coeName,
    payload.labTypeName,
    payload.academicYearLabel ? `AY ${payload.academicYearLabel}` : '',
    payload.semesterName,
    waveLabel,
    labCode,
  ].filter(Boolean)

  const setAnswer = (questionKey, value) => {
    setAnswers((prev) => ({ ...prev, [questionKey]: value }))
  }

  const toggleCheckbox = (questionKey, optionValue) => {
    setAnswers((prev) => {
      const current = Array.isArray(prev[questionKey]) ? prev[questionKey] : []
      const next = current.includes(optionValue)
        ? current.filter((item) => item !== optionValue)
        : [...current, optionValue]
      return { ...prev, [questionKey]: next }
    })
  }

  const setGridAnswer = (questionKey, rowKey, colValue) => {
    setAnswers((prev) => {
      const currentRowMap =
        prev[questionKey] && typeof prev[questionKey] === 'object'
          ? prev[questionKey]
          : {}
      return {
        ...prev,
        [questionKey]: {
          ...currentRowMap,
          [rowKey]: colValue,
        },
      }
    })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (previewMode) return
    onSubmit?.(answers)
  }

  const renderQuestionControl = (question, index) => {
    const qKey = String(question.formQuestionId ?? question.questionId ?? index)
    const inputId = `${instanceId}-q-${qKey}`
    const value = answers[qKey]
    const options = Array.isArray(question.options) ? question.options : []

    switch (question.type) {
      case 'EMAIL':
        return (
          <input
            id={inputId}
            type="email"
            className="learner-form-input"
            placeholder="name@example.com"
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(qKey, e.target.value)}
            required={Boolean(question.required)}
            autoComplete="email"
          />
        )

      case 'SHORT_TEXT':
        return (
          <input
            id={inputId}
            type="text"
            className="learner-form-input"
            placeholder="Your answer"
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(qKey, e.target.value)}
            required={Boolean(question.required)}
          />
        )

      case 'PARAGRAPH':
        return (
          <textarea
            id={inputId}
            rows={4}
            className="learner-form-textarea"
            placeholder="Share your thoughts..."
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(qKey, e.target.value)}
            required={Boolean(question.required)}
          />
        )

      case 'DROPDOWN':
        return (
          <select
            id={inputId}
            className="learner-form-select"
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(qKey, e.target.value)}
            required={Boolean(question.required)}
          >
            <option value="">Select an option</option>
            {options.map((opt, optIdx) => {
              const optVal = opt.value ?? opt.label ?? String(optIdx)
              return (
                <option key={getOptionKey(opt, optIdx)} value={optVal}>
                  {opt.label}
                </option>
              )
            })}
          </select>
        )

      case 'MCQ':
        return (
          <div className="learner-form-choice-list" role="radiogroup" aria-labelledby={`${inputId}-label`}>
            {options.map((opt, optIdx) => {
              const optVal = opt.value ?? opt.label ?? String(optIdx)
              const optId = `${inputId}-opt-${optIdx}`
              return (
                <label key={getOptionKey(opt, optIdx)} htmlFor={optId} className="learner-form-choice">
                  <input
                    id={optId}
                    type="radio"
                    name={inputId}
                    value={optVal}
                    checked={value === optVal}
                    onChange={() => setAnswer(qKey, optVal)}
                    required={Boolean(question.required) && optIdx === 0}
                  />
                  <span>{opt.label}</span>
                </label>
              )
            })}
          </div>
        )

      case 'CHECKBOX': {
        const selectedList = Array.isArray(value) ? value : []
        return (
          <div className="learner-form-choice-list" role="group" aria-labelledby={`${inputId}-label`}>
            {options.map((opt, optIdx) => {
              const optVal = opt.value ?? opt.label ?? String(optIdx)
              const optId = `${inputId}-chk-${optIdx}`
              return (
                <label key={getOptionKey(opt, optIdx)} htmlFor={optId} className="learner-form-choice">
                  <input
                    id={optId}
                    type="checkbox"
                    value={optVal}
                    checked={selectedList.includes(optVal)}
                    onChange={() => toggleCheckbox(qKey, optVal)}
                  />
                  <span>{opt.label}</span>
                </label>
              )
            })}
          </div>
        )
      }

      case 'LINEAR_SCALE': {
        const scaleValues = buildScaleValues(question.scaleConfig)
        const minLabel = question.scaleConfig?.minLabel
        const maxLabel = question.scaleConfig?.maxLabel
        return (
          <div className="learner-form-scale-wrap">
            <div
              className="learner-form-scale"
              role="radiogroup"
              aria-labelledby={`${inputId}-label`}
            >
              {scaleValues.map((num, scaleIdx) => {
                const strVal = String(num)
                const optId = `${inputId}-scale-${num}`
                const isSelected = value === strVal
                return (
                  <label
                    key={num}
                    htmlFor={optId}
                    className={`learner-form-scale-item ${
                      isSelected ? 'learner-form-scale-item--selected' : ''
                    }`}
                  >
                    <input
                      id={optId}
                      type="radio"
                      name={inputId}
                      value={strVal}
                      checked={isSelected}
                      onChange={() => setAnswer(qKey, strVal)}
                      required={Boolean(question.required) && scaleIdx === 0}
                      className="learner-form-sr-only"
                    />
                    <span>{num}</span>
                  </label>
                )
              })}
            </div>
            {(minLabel || maxLabel) ? (
              <div className="learner-form-scale-labels">
                <span>{minLabel ?? ''}</span>
                <span>{maxLabel ?? ''}</span>
              </div>
            ) : null}
          </div>
        )
      }

      case 'GRID': {
        const gridRows = Array.isArray(question.gridRows) ? question.gridRows : []
        const gridColumns = Array.isArray(question.gridColumns) ? question.gridColumns : []
        const gridAnswer = value && typeof value === 'object' ? value : {}

        if (gridRows.length === 0 || gridColumns.length === 0) {
          return <p className="learner-form-empty-note">Grid rows or columns are not configured.</p>
        }

        return (
          <div className="learner-form-grid-scroll">
            <table className="learner-form-grid-table">
              <thead>
                <tr>
                  <th scope="col" className="learner-form-grid-row-head">
                    <span className="learner-form-sr-only">Item</span>
                  </th>
                  {gridColumns.map((col, colIdx) => (
                    <th key={getOptionKey(col, colIdx)} scope="col">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gridRows.map((row, rowIdx) => {
                  const rowKey = getOptionKey(row, rowIdx)
                  const rowName = `${inputId}-row-${rowKey}`
                  return (
                    <tr key={rowKey}>
                      <th scope="row" className="learner-form-grid-row-label">
                        {row.label}
                      </th>
                      {gridColumns.map((col, colIdx) => {
                        const colVal = col.value ?? col.label ?? String(colIdx)
                        const cellId = `${rowName}-col-${colIdx}`
                        return (
                          <td key={getOptionKey(col, colIdx)} className="learner-form-grid-cell">
                            <input
                              id={cellId}
                              type="radio"
                              name={rowName}
                              value={colVal}
                              checked={gridAnswer[rowKey] === colVal}
                              onChange={() => setGridAnswer(qKey, rowKey, colVal)}
                              required={Boolean(question.required) && colIdx === 0}
                              aria-label={`${row.label}: ${col.label}`}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      }

      default:
        return (
          <input
            id={inputId}
            type="text"
            className="learner-form-input"
            placeholder="Your answer"
            value={typeof value === 'string' ? value : ''}
            onChange={(e) => setAnswer(qKey, e.target.value)}
            required={Boolean(question.required)}
          />
        )
    }
  }

  return (
    <form className="learner-form" onSubmit={handleSubmit} noValidate={previewMode}>
      <header className="learner-form-header">
        <div className="learner-form-brand-row">
          <span className="learner-form-brand-badge">NPS</span>
          {payload.version ? (
            <span className="learner-form-version">v{payload.version}</span>
          ) : null}
        </div>

        <h2 className="learner-form-title">{payload.name}</h2>

        {learnerName ? (
          <p className="learner-form-greeting">
            Hi {learnerName}, please take a moment to share your feedback.
          </p>
        ) : null}

        {payload.description ? (
          <p className="learner-form-description">{payload.description}</p>
        ) : null}

        {metaItems.length > 0 ? (
          <div className="learner-form-meta" aria-label="Survey context">
            {metaItems.map((item) => (
              <span key={item} className="learner-form-meta-chip">
                {item}
              </span>
            ))}
          </div>
        ) : null}
      </header>

      {questions.length === 0 ? (
        <div className="learner-form-empty">
          <p className="learner-form-empty-title">No questions in this form yet</p>
          <p className="learner-form-empty-note">
            Once questions are added to this survey form, they will appear here exactly as learners see them.
          </p>
        </div>
      ) : (
        <ol className="learner-form-questions">
          {questions.map((question, index) => {
            const qKey = String(question.formQuestionId ?? question.questionId ?? index)
            const labelId = `${instanceId}-q-${qKey}-label`
            const isFieldInput =
              question.type === 'EMAIL' ||
              question.type === 'SHORT_TEXT' ||
              question.type === 'PARAGRAPH' ||
              question.type === 'DROPDOWN'

            return (
              <li key={qKey} className="learner-form-question-card">
                <div className="learner-form-question-head">
                  {isFieldInput ? (
                    <label
                      id={labelId}
                      htmlFor={`${instanceId}-q-${qKey}`}
                      className="learner-form-question-title"
                    >
                      <span className="learner-form-question-num">{index + 1}.</span>
                      <span>{question.text}</span>
                      {question.required ? (
                        <span className="learner-form-required" aria-label="Required">
                          *
                        </span>
                      ) : null}
                    </label>
                  ) : (
                    <span id={labelId} className="learner-form-question-title">
                      <span className="learner-form-question-num">{index + 1}.</span>
                      <span>{question.text}</span>
                      {question.required ? (
                        <span className="learner-form-required" aria-label="Required">
                          *
                        </span>
                      ) : null}
                    </span>
                  )}
                </div>

                <div className="learner-form-question-body">
                  {renderQuestionControl(question, index)}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {!compact ? (
        <footer className="learner-form-footer">
          <div className="learner-form-footer-actions">
            <button
              type="submit"
              className="learner-form-submit"
              disabled={previewMode || questions.length === 0}
              aria-disabled={previewMode || questions.length === 0}
            >
              Submit feedback
            </button>
            {Object.keys(answers).length > 0 ? (
              <button
                type="button"
                className="learner-form-clear"
                onClick={() => setAnswers({})}
              >
                Clear responses
              </button>
            ) : null}
          </div>
          {previewMode ? (
            <p className="learner-form-preview-note">
              Preview mode — submit is disabled so no responses are recorded.
            </p>
          ) : null}
        </footer>
      ) : null}
    </form>
  )
}
