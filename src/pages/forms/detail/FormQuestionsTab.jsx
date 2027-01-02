import { useEffect, useState } from 'react'
import {
  fetchBankQuestions,
  fetchFormRender,
  fetchQuestionBanksForWizard,
  saveFormQuestions,
} from '../../../services/surveyFormService'
import { FormPreview } from './FormPreview'

/**
 * Form and mapping tab: reword, reorder, require, remove and add questions.
 * Questions are saved with PUT /forms/{id}/questions (the order is kept).
 */
export function FormQuestionsTab({ form, initialQuestions, onSaved }) {
  const canEdit = form.status === 'DRAFT'

  const [rows, setRows] = useState(initialQuestions)
  const [isDirty, setIsDirty] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    setRows(initialQuestions)
    setIsDirty(false)
  }, [initialQuestions])

  const [banks, setBanks] = useState(null)
  const [bankId, setBankId] = useState('')
  const [bankQuestions, setBankQuestions] = useState([])
  const [isLoadingBank, setIsLoadingBank] = useState(false)

  const [preview, setPreview] = useState(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)

  const update = (nextRows) => {
    setRows(nextRows)
    setIsDirty(true)
    setMessage('')
    setError('')
  }

  const changeRow = (index, changes) =>
    update(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)))

  const moveRow = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= rows.length) return
    const next = [...rows]
    ;[next[index], next[target]] = [next[target], next[index]]
    update(next)
  }

  const removeRow = (index) => update(rows.filter((_, i) => i !== index))

  const openBankPicker = async () => {
    setError('')
    try {
      const { banks: loadedBanks } = await fetchQuestionBanksForWizard()
      setBanks(loadedBanks)
      if (loadedBanks.length > 0) {
        await loadBank(String(loadedBanks[0].id))
      }
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'Unable to load banks.',
      )
    }
  }

  const loadBank = async (id) => {
    setBankId(id)
    setIsLoadingBank(true)
    try {
      setBankQuestions(await fetchBankQuestions(id))
    } catch (loadError) {
      setBankQuestions([])
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Unable to load bank questions.',
      )
    } finally {
      setIsLoadingBank(false)
    }
  }

  const addFromBank = (question) => {
    update([
      ...rows,
      {
        formQuestionId: null,
        questionId: question.id,
        code: question.code,
        originalText: question.question,
        rewordedText: '',
        typeLabel: question.type,
        nps: Boolean(question.nps),
        isRequired: true,
      },
    ])
  }

  const handleSave = async () => {
    if (rows.length === 0) {
      setError('A form needs at least one question.')
      return
    }

    setIsSaving(true)
    setError('')
    setMessage('')

    try {
      const saved = await saveFormQuestions(form.id, rows)
      setRows(saved)
      setIsDirty(false)
      setMessage('Questions saved.')
      onSaved(saved)
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'Failed to save questions.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handlePreview = async () => {
    setIsLoadingPreview(true)
    setError('')
    try {
      setPreview(await fetchFormRender(form.id))
    } catch (previewError) {
      setPreview(null)
      setError(
        previewError instanceof Error
          ? previewError.message
          : 'Unable to load the preview.',
      )
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const usedQuestionIds = new Set(rows.map((row) => row.questionId))

  return (
    <div className="form-questions">
      {!canEdit ? (
        <div className="form-detail-missing" role="note">
          Questions can only be changed while the form is a draft. Create a new
          version to change them.
        </div>
      ) : null}

      {rows.length === 0 ? (
        <p className="survey-state-text">This form has no questions yet.</p>
      ) : (
        <ol className="form-questions-list">
          {rows.map((row, index) => (
            <li key={`${row.questionId}-${index}`} className="form-question-card">
              <div className="form-question-top">
                <span className="form-question-code">
                  {row.code}
                  {row.nps ? (
                    <span className="create-form-question-badge create-form-question-badge--nps">
                      NPS
                    </span>
                  ) : null}
                </span>
                <span className="create-form-question-badge">{row.typeLabel}</span>
                {canEdit ? (
                  <span className="form-question-actions">
                    <button
                      type="button"
                      className="form-question-button"
                      onClick={() => moveRow(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${row.code} up`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="form-question-button"
                      onClick={() => moveRow(index, 1)}
                      disabled={index === rows.length - 1}
                      aria-label={`Move ${row.code} down`}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="form-question-button form-question-button--danger"
                      onClick={() => removeRow(index)}
                    >
                      Remove
                    </button>
                  </span>
                ) : null}
              </div>

              <label className="create-form-label" htmlFor={`fq-text-${index}`}>
                Question
              </label>
              <input
                id={`fq-text-${index}`}
                className="create-form-control"
                value={row.rewordedText || (canEdit ? '' : row.originalText)}
                placeholder={row.originalText}
                maxLength={1000}
                onChange={(event) =>
                  changeRow(index, { rewordedText: event.target.value })
                }
                disabled={!canEdit}
              />
              {canEdit ? (
                <small className="form-question-hint">
                  Leave empty to use the bank wording.
                </small>
              ) : null}

              <label className="form-question-required">
                <input
                  type="checkbox"
                  checked={row.isRequired}
                  onChange={(event) =>
                    changeRow(index, { isRequired: event.target.checked })
                  }
                  disabled={!canEdit}
                />{' '}
                Required
              </label>
            </li>
          ))}
        </ol>
      )}

      {error ? (
        <p className="create-form-submit-error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="form-question-saved" role="status">
          {message}
        </p>
      ) : null}

      <div className="form-detail-actions form-questions-footer">
        <button
          type="button"
          className="page-action-button page-action-button--secondary"
          onClick={handlePreview}
          disabled={isLoadingPreview || isDirty || rows.length === 0}
          title={isDirty ? 'Save your changes first' : undefined}
        >
          {isLoadingPreview ? 'Loading preview...' : 'Preview as learner'}
        </button>
        {canEdit ? (
          <>
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={openBankPicker}
              disabled={isSaving}
            >
              Add from bank
            </button>
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              onClick={handleSave}
              disabled={isSaving || !isDirty}
            >
              {isSaving ? 'Saving...' : 'Save questions'}
            </button>
          </>
        ) : null}
      </div>

      {banks ? (
        <div className="form-bank-picker">
          <label className="create-form-label" htmlFor="fq-bank">
            Question bank
          </label>
          <select
            id="fq-bank"
            className="create-form-control"
            value={bankId}
            onChange={(event) => loadBank(event.target.value)}
          >
            {banks.map((bank) => (
              <option key={bank.id} value={bank.id}>
                {bank.name}
              </option>
            ))}
          </select>
          {isLoadingBank ? (
            <p className="survey-state-text">Loading questions...</p>
          ) : (
            <ul className="create-form-question-list">
              {bankQuestions.map((question) => (
                <li key={question.id} className="form-bank-row">
                  <span className="create-form-question-text">
                    {question.question}
                  </span>
                  <span className="create-form-question-badge">{question.type}</span>
                  <button
                    type="button"
                    className="form-question-button"
                    onClick={() => addFromBank(question)}
                    disabled={usedQuestionIds.has(question.id)}
                  >
                    {usedQuestionIds.has(question.id) ? 'Added' : 'Add'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {preview ? <FormPreview render={preview} /> : null}
    </div>
  )
}
