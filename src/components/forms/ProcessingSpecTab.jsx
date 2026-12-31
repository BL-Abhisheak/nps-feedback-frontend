import { useEffect, useMemo, useState } from 'react'
import { saveProcessingSpec } from '../../services/surveyFormService'
import './ProcessingSpecTab.css'

const TYPE_LABELS = {
  EMAIL: 'Email',
  SHORT_TEXT: 'Short answer',
  PARAGRAPH: 'Paragraph',
  MCQ: 'Multiple choice',
  CHECKBOX: 'Checkboxes',
  DROPDOWN: 'Dropdown',
  LINEAR_SCALE: 'Linear scale',
  GRID: 'Multiple-choice grid',
}

function questionKeyOf(q) {
  return String(q.formQuestionId ?? q.questionId ?? q.code)
}

function findMatchingField(fields, question) {
  if (!Array.isArray(fields)) return null
  return fields.find(
    (f) =>
      (question.formQuestionId != null && f.formQuestionId === question.formQuestionId) ||
      (question.questionId != null && f.questionId === question.questionId) ||
      (question.code &&
        f.questionCode &&
        f.questionCode.toLowerCase() === question.code.toLowerCase()),
  )
}

function buildInitialRuleState(spec, questions) {
  const byKey = {}
  const hasSavedFields = Array.isArray(spec?.fields) && spec.fields.length > 0

  questions.forEach((q) => {
    const key = questionKeyOf(q)
    const field = findMatchingField(spec?.fields, q)
    const hasField = Boolean(field)
    const process = Array.isArray(field?.process) ? field.process : []

    const npsRule = process.find((r) => r.compute === 'nps')
    const meanRule = process.find((r) => r.compute === 'mean')
    const countGtRule = process.find((r) => r.compute === 'count_gt')
    const distRule = process.find((r) => r.compute === 'distribution')
    const gridRule = process.find((r) => r.compute === 'percent_per_row')
    const aiRule = process.find((r) => r.ai === 'summarize')

    const scaleMin = q.scaleConfig?.min ?? 0
    const scaleMax = q.scaleConfig?.max ?? 10
    const defaultCountGtX = scaleMax >= 10 ? 8 : Math.max(scaleMin, scaleMax - 1)
    const firstGridCol = Array.isArray(q.gridColumns) ? (q.gridColumns[0]?.label ?? '') : ''

    // If no saved spec exists yet for this question, initialize with prototype defaults.
    const useDefaults = !hasField && (!hasSavedFields || q.type !== 'EMAIL')

    byKey[key] = {
      nps: hasField ? Boolean(npsRule) : Boolean(useDefaults && q.type === 'LINEAR_SCALE' && q.nps),
      detractorMax: npsRule?.detractorMax ?? Math.min(6, scaleMax - 1),
      promoterMin: npsRule?.promoterMin ?? Math.min(9, scaleMax),
      mean: hasField ? Boolean(meanRule) : Boolean(useDefaults && q.type === 'LINEAR_SCALE' && !q.nps),
      countGt: hasField ? Boolean(countGtRule) : false,
      countGtX: countGtRule?.x ?? defaultCountGtX,
      distribution: hasField
        ? Boolean(distRule)
        : Boolean(
            useDefaults && (q.type === 'MCQ' || q.type === 'CHECKBOX' || q.type === 'DROPDOWN'),
          ),
      percentPerRow: hasField ? Boolean(gridRule) : Boolean(useDefaults && q.type === 'GRID'),
      percentPerRowValue: gridRule?.value ?? (useDefaults && q.type === 'GRID' ? firstGridCol : ''),
      aiSummarize: hasField
        ? Boolean(aiRule)
        : Boolean(useDefaults && (q.type === 'PARAGRAPH' || q.type === 'SHORT_TEXT')),
    }
  })
  return byKey
}

function buildSpecPayload(formCode, questions, ruleState) {
  const fields = []
  questions.forEach((q) => {
    const key = questionKeyOf(q)
    const state = ruleState[key]
    if (!state) return

    const process = []
    if (q.type === 'LINEAR_SCALE') {
      if (state.nps) {
        process.push({
          compute: 'nps',
          detractorMax: Number(state.detractorMax),
          promoterMin: Number(state.promoterMin),
        })
      }
      if (state.mean) {
        process.push({ compute: 'mean' })
      }
      if (state.countGt) {
        process.push({ compute: 'count_gt', x: Number(state.countGtX) })
      }
    } else if (q.type === 'MCQ' || q.type === 'CHECKBOX' || q.type === 'DROPDOWN') {
      if (state.distribution) {
        process.push({ compute: 'distribution' })
      }
    } else if (q.type === 'GRID') {
      if (state.percentPerRow) {
        const rule = { compute: 'percent_per_row' }
        if (state.percentPerRowValue?.trim()) {
          rule.value = state.percentPerRowValue.trim()
        }
        process.push(rule)
      }
    } else if (q.type === 'PARAGRAPH' || q.type === 'SHORT_TEXT') {
      if (state.aiSummarize) {
        process.push({ ai: 'summarize' })
      }
    }

    if (process.length > 0) {
      fields.push({
        ...(q.formQuestionId != null ? { formQuestionId: q.formQuestionId } : {}),
        ...(q.questionId != null ? { questionId: q.questionId } : {}),
        ...(q.code ? { questionCode: q.code } : {}),
        process,
      })
    }
  })

  const payload = { fields }
  if (formCode.trim()) {
    payload.formCode = formCode.trim()
  }
  return payload
}

/**
 * Processing tab and JSON view (FORM-FE-06).
 * Lets admins configure compute / AI summarize rules per mapped question,
 * view/copy/edit the raw processing_spec_json, and save via PUT /forms/{id}/processing-spec.
 */
export function ProcessingSpecTab({
  formId,
  formStatus,
  questions,
  spec,
  isLoading,
  error,
  onReload,
  onSpecSaved,
  onLiveSpecChange,
  hideFooterSave = false,
}) {
  const isReadOnly = formStatus === 'RETIRED'
  const [formCode, setFormCode] = useState('')
  const [ruleState, setRuleState] = useState({})
  const [isRawJsonMode, setIsRawJsonMode] = useState(false)
  const [rawJsonText, setRawJsonText] = useState('')
  const [rawJsonError, setRawJsonError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveNotice, setSaveNotice] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setFormCode(spec?.formCode ?? '')
    setRuleState(buildInitialRuleState(spec, questions))
    setSaveError('')
    setRawJsonError('')
  }, [spec, questions])

  const livePayload = useMemo(
    () => buildSpecPayload(formCode, questions, ruleState),
    [formCode, questions, ruleState],
  )

  const formattedJson = useMemo(
    () => JSON.stringify(livePayload, null, 2),
    [livePayload],
  )

  useEffect(() => {
    if (!isRawJsonMode) {
      setRawJsonText(formattedJson)
      setRawJsonError('')
    }
  }, [formattedJson, isRawJsonMode])

  useEffect(() => {
    if (!onLiveSpecChange) return
    if (isRawJsonMode) {
      try {
        onLiveSpecChange(JSON.parse(rawJsonText))
        return
      } catch {
        // Fall back to livePayload while raw JSON is being edited
      }
    }
    onLiveSpecChange(livePayload)
  }, [isRawJsonMode, livePayload, onLiveSpecChange, rawJsonText])

  const updateQuestionRule = (qKey, patch) => {
    setSaveNotice('')
    setSaveError('')
    setRuleState((prev) => ({
      ...prev,
      [qKey]: {
        ...prev[qKey],
        ...patch,
      },
    }))
  }

  const handleAutoFillDefaults = () => {
    if (isReadOnly) return
    setSaveNotice('')
    setSaveError('')
    setRuleState((prev) => {
      const next = { ...prev }
      questions.forEach((q) => {
        const key = questionKeyOf(q)
        const curr = next[key] ?? {}
        if (q.type === 'LINEAR_SCALE') {
          next[key] = {
            ...curr,
            nps: q.nps ? true : curr.nps,
            mean: true,
          }
        } else if (q.type === 'MCQ' || q.type === 'CHECKBOX' || q.type === 'DROPDOWN') {
          next[key] = { ...curr, distribution: true }
        } else if (q.type === 'GRID') {
          next[key] = { ...curr, percentPerRow: true }
        } else if (q.type === 'PARAGRAPH' || q.type === 'SHORT_TEXT') {
          next[key] = { ...curr, aiSummarize: q.type === 'PARAGRAPH' ? true : curr.aiSummarize }
        }
      })
      return next
    })
  }

  const handleCopyJson = async () => {
    const textToCopy = isRawJsonMode ? rawJsonText : formattedJson
    try {
      await navigator.clipboard.writeText(textToCopy)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setSaveError('Unable to copy JSON to clipboard.')
    }
  }

  const handleApplyRawJson = () => {
    try {
      const parsed = JSON.parse(rawJsonText)
      setFormCode(parsed?.formCode ?? parsed?.form_code ?? '')
      setRuleState(buildInitialRuleState(parsed, questions))
      setRawJsonError('')
      setIsRawJsonMode(false)
    } catch (err) {
      setRawJsonError(
        err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON syntax.',
      )
    }
  }

  const handleSave = async () => {
    if (isReadOnly || isSaving) return
    setSaveError('')
    setSaveNotice('')
    setRawJsonError('')

    let payloadToSave = livePayload
    if (isRawJsonMode) {
      try {
        payloadToSave = JSON.parse(rawJsonText)
      } catch (err) {
        setRawJsonError(
          err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON syntax.',
        )
        return
      }
    }

    if (!Array.isArray(payloadToSave?.fields) || payloadToSave.fields.length === 0) {
      setSaveError('Select at least one processing rule before saving.')
      return
    }

    setIsSaving(true)
    try {
      const saved = await saveProcessingSpec(formId, payloadToSave)
      onSpecSaved?.(saved)
      setSaveNotice('Processing spec saved.')
      setIsRawJsonMode(false)
    } catch (err) {
      const details = Array.isArray(err?.fieldErrors)
        ? err.fieldErrors.map((d) => `${d.field}: ${d.message}`).join(' | ')
        : ''
      setSaveError(
        details || (err instanceof Error ? err.message : 'Failed to save processing spec.'),
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading && !spec) {
    return <p className="survey-state-text">Loading processing spec...</p>
  }

  if (error) {
    return (
      <div className="form-preview-error" role="alert">
        <p className="survey-state-error">{error}</p>
        <button
          type="button"
          className="page-action-button page-action-button--secondary"
          onClick={onReload}
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="processing-tab">
      {saveNotice ? (
        <div className="create-form-info-banner" role="status">
          {saveNotice}
        </div>
      ) : null}

      {saveError ? (
        <p className="create-form-submit-error" role="alert">
          {saveError}
        </p>
      ) : null}

      {questions.length === 0 ? (
        <p className="survey-state-text">
          No questions are mapped to this form yet. Add questions on the left to configure processing rules.
        </p>
      ) : (
        <>
          <div className="processing-compact-list">
            {questions.map((q) => {
              const qKey = questionKeyOf(q)
              const state = ruleState[qKey] ?? {}
              const scaleMin = q.scaleConfig?.min ?? 0
              const scaleMax = q.scaleConfig?.max ?? 10
              const typeLabel = TYPE_LABELS[q.type] || q.type

              return (
                <div key={qKey} className="processing-row">
                  <div className="processing-row-head">
                    <strong>{q.text}</strong>
                    <span className="form-detail-chip">{typeLabel}</span>
                  </div>

                  <div className="processing-rules-inline">
                    {q.type === 'LINEAR_SCALE' ? (
                      <>
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.nps)}
                            onChange={(e) => updateQuestionRule(qKey, { nps: e.target.checked })}
                            disabled={isReadOnly || isSaving}
                          />
                          <span>NPS score</span>
                        </label>
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.mean)}
                            onChange={(e) => updateQuestionRule(qKey, { mean: e.target.checked })}
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Mean</span>
                        </label>
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.countGt)}
                            onChange={(e) =>
                              updateQuestionRule(qKey, { countGt: e.target.checked })
                            }
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Count greater than</span>
                          <input
                            type="number"
                            className="processing-inline-input"
                            min={scaleMin}
                            max={scaleMax}
                            value={state.countGtX ?? 8}
                            onChange={(e) =>
                              updateQuestionRule(qKey, {
                                countGtX: e.target.value,
                                countGt: true,
                              })
                            }
                            disabled={isReadOnly || isSaving}
                            aria-label={`Count greater than threshold for ${q.text}`}
                          />
                        </label>
                      </>
                    ) : q.type === 'MCQ' || q.type === 'CHECKBOX' || q.type === 'DROPDOWN' ? (
                      <label className="processing-rule-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(state.distribution)}
                          onChange={(e) =>
                            updateQuestionRule(qKey, { distribution: e.target.checked })
                          }
                          disabled={isReadOnly || isSaving}
                        />
                        <span>Distribution</span>
                      </label>
                    ) : q.type === 'GRID' ? (
                      <label className="processing-rule-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(state.percentPerRow)}
                          onChange={(e) =>
                            updateQuestionRule(qKey, { percentPerRow: e.target.checked })
                          }
                          disabled={isReadOnly || isSaving}
                        />
                        <span>% per row</span>
                      </label>
                    ) : q.type === 'PARAGRAPH' || q.type === 'SHORT_TEXT' ? (
                      <label className="processing-rule-toggle">
                        <input
                          type="checkbox"
                          checked={Boolean(state.aiSummarize)}
                          onChange={(e) =>
                            updateQuestionRule(qKey, { aiSummarize: e.target.checked })
                          }
                          disabled={isReadOnly || isSaving}
                        />
                        <span>AI summary</span>
                      </label>
                    ) : (
                      <span className="processing-muted-note">
                        Identifies the respondent; not analysed.
                      </span>
                    )}
                  </div>
                </div>
              )
            })}

            <p className="processing-muted-note">
              AI summaries call the same AI API the current system uses.
            </p>
          </div>

          {!isReadOnly && !hideFooterSave ? (
            <div className="processing-footer-bar">
              <span className="processing-muted-note">
                Rules update the JSON tab live and save with the form.
              </span>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={handleSave}
                disabled={isSaving || questions.length === 0}
              >
                {isSaving ? 'Saving...' : 'Save processing spec'}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
