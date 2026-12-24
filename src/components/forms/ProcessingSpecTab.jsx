import { useEffect, useMemo, useState } from 'react'
import { saveProcessingSpec } from '../../services/surveyFormService'
import './ProcessingSpecTab.css'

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
  questions.forEach((q) => {
    const key = questionKeyOf(q)
    const field = findMatchingField(spec?.fields, q)
    const process = Array.isArray(field?.process) ? field.process : []

    const npsRule = process.find((r) => r.compute === 'nps')
    const meanRule = process.find((r) => r.compute === 'mean')
    const countGtRule = process.find((r) => r.compute === 'count_gt')
    const distRule = process.find((r) => r.compute === 'distribution')
    const gridRule = process.find((r) => r.compute === 'percent_per_row')
    const aiRule = process.find((r) => r.ai === 'summarize')

    const scaleMin = q.scaleConfig?.min ?? 0
    const scaleMax = q.scaleConfig?.max ?? 10

    byKey[key] = {
      nps: Boolean(npsRule),
      detractorMax: npsRule?.detractorMax ?? Math.min(6, scaleMax - 1),
      promoterMin: npsRule?.promoterMin ?? Math.min(9, scaleMax),
      mean: Boolean(meanRule),
      countGt: Boolean(countGtRule),
      countGtX: countGtRule?.x ?? Math.max(scaleMin, scaleMax - 1),
      distribution: Boolean(distRule),
      percentPerRow: Boolean(gridRule),
      percentPerRowValue: gridRule?.value ?? '',
      aiSummarize: Boolean(aiRule),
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
      <div className="form-preview-toolbar">
        <div>
          <h2 className="create-form-section-title">Processing spec &amp; JSON view</h2>
          <p className="form-preview-subtitle">
            Configure how responses are aggregated (NPS, mean, distribution, AI summary) and inspect the JSON spec.
          </p>
        </div>
        <div className="form-detail-actions">
          {!isReadOnly && questions.length > 0 ? (
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={handleAutoFillDefaults}
              disabled={isSaving}
            >
              Auto-fill defaults
            </button>
          ) : null}
          <button
            type="button"
            className="page-action-button page-action-button--primary"
            onClick={handleSave}
            disabled={isReadOnly || isSaving || questions.length === 0}
          >
            {isSaving ? 'Saving...' : 'Save processing spec'}
          </button>
        </div>
      </div>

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
          No questions are mapped to this form yet. Map questions first to configure processing rules.
        </p>
      ) : (
        <div className="processing-layout">
          <div className="processing-editor">
            <div className="create-form-field">
              <label className="create-form-label" htmlFor="processing-form-code">
                Form code (optional)
              </label>
              <input
                id="processing-form-code"
                type="text"
                className="create-form-control"
                maxLength={100}
                placeholder="e.g. FEL_SEM5_FEEDBACK"
                value={formCode}
                onChange={(e) => {
                  setSaveNotice('')
                  setFormCode(e.target.value)
                }}
                disabled={isReadOnly || isSaving}
              />
            </div>

            <div className="processing-question-list">
              {questions.map((q, index) => {
                const qKey = questionKeyOf(q)
                const state = ruleState[qKey] ?? {}
                const scaleMin = q.scaleConfig?.min ?? 0
                const scaleMax = q.scaleConfig?.max ?? 10
                const gridColumns = Array.isArray(q.gridColumns) ? q.gridColumns : []

                return (
                  <div key={qKey} className="processing-question-card">
                    <div className="processing-question-head">
                      <span className="processing-question-title">
                        {index + 1}. {q.text}
                      </span>
                      <div className="processing-question-badges">
                        {q.code ? <span className="form-detail-chip">{q.code}</span> : null}
                        <span className="form-detail-chip">{q.type}</span>
                      </div>
                    </div>

                    {q.type === 'LINEAR_SCALE' ? (
                      <div className="processing-rules">
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.nps)}
                            onChange={(e) => updateQuestionRule(qKey, { nps: e.target.checked })}
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Compute NPS</span>
                        </label>
                        {state.nps ? (
                          <div className="processing-rule-params">
                            <label className="processing-param">
                              <span>Detractor max</span>
                              <input
                                type="number"
                                min={scaleMin}
                                max={scaleMax}
                                value={state.detractorMax}
                                onChange={(e) =>
                                  updateQuestionRule(qKey, { detractorMax: e.target.value })
                                }
                                disabled={isReadOnly || isSaving}
                              />
                            </label>
                            <label className="processing-param">
                              <span>Promoter min</span>
                              <input
                                type="number"
                                min={scaleMin}
                                max={scaleMax}
                                value={state.promoterMin}
                                onChange={(e) =>
                                  updateQuestionRule(qKey, { promoterMin: e.target.value })
                                }
                                disabled={isReadOnly || isSaving}
                              />
                            </label>
                          </div>
                        ) : null}

                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.mean)}
                            onChange={(e) => updateQuestionRule(qKey, { mean: e.target.checked })}
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Compute mean</span>
                        </label>

                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.countGt)}
                            onChange={(e) => updateQuestionRule(qKey, { countGt: e.target.checked })}
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Compute count_gt (score &gt; x)</span>
                        </label>
                        {state.countGt ? (
                          <div className="processing-rule-params">
                            <label className="processing-param">
                              <span>Threshold x ({scaleMin}–{scaleMax})</span>
                              <input
                                type="number"
                                min={scaleMin}
                                max={scaleMax}
                                value={state.countGtX}
                                onChange={(e) =>
                                  updateQuestionRule(qKey, { countGtX: e.target.value })
                                }
                                disabled={isReadOnly || isSaving}
                              />
                            </label>
                          </div>
                        ) : null}
                      </div>
                    ) : q.type === 'MCQ' || q.type === 'CHECKBOX' || q.type === 'DROPDOWN' ? (
                      <div className="processing-rules">
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.distribution)}
                            onChange={(e) =>
                              updateQuestionRule(qKey, { distribution: e.target.checked })
                            }
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Compute option distribution</span>
                        </label>
                      </div>
                    ) : q.type === 'GRID' ? (
                      <div className="processing-rules">
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.percentPerRow)}
                            onChange={(e) =>
                              updateQuestionRule(qKey, { percentPerRow: e.target.checked })
                            }
                            disabled={isReadOnly || isSaving}
                          />
                          <span>Compute percent_per_row</span>
                        </label>
                        {state.percentPerRow && gridColumns.length > 0 ? (
                          <div className="processing-rule-params">
                            <label className="processing-param processing-param--wide">
                              <span>Target column (optional)</span>
                              <select
                                value={state.percentPerRowValue}
                                onChange={(e) =>
                                  updateQuestionRule(qKey, { percentPerRowValue: e.target.value })
                                }
                                disabled={isReadOnly || isSaving}
                              >
                                <option value="">All columns</option>
                                {gridColumns.map((col, idx) => (
                                  <option key={col.optionId ?? idx} value={col.label}>
                                    {col.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        ) : null}
                      </div>
                    ) : q.type === 'PARAGRAPH' || q.type === 'SHORT_TEXT' ? (
                      <div className="processing-rules">
                        <label className="processing-rule-toggle">
                          <input
                            type="checkbox"
                            checked={Boolean(state.aiSummarize)}
                            onChange={(e) =>
                              updateQuestionRule(qKey, { aiSummarize: e.target.checked })
                            }
                            disabled={isReadOnly || isSaving}
                          />
                          <span>AI summarize responses (ai: &quot;summarize&quot;)</span>
                        </label>
                      </div>
                    ) : (
                      <p className="processing-muted-note">
                        Identifier field — no aggregation or AI rules apply.
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <aside className="processing-json-panel" aria-label="Processing spec JSON">
            <div className="processing-json-header">
              <strong>JSON view</strong>
              <div className="processing-json-actions">
                {!isReadOnly ? (
                  <button
                    type="button"
                    className="processing-json-btn"
                    onClick={() => {
                      if (isRawJsonMode) {
                        handleApplyRawJson()
                      } else {
                        setRawJsonText(formattedJson)
                        setIsRawJsonMode(true)
                      }
                    }}
                  >
                    {isRawJsonMode ? 'Apply JSON' : 'Edit JSON'}
                  </button>
                ) : null}
                {isRawJsonMode ? (
                  <button
                    type="button"
                    className="processing-json-btn"
                    onClick={() => {
                      setIsRawJsonMode(false)
                      setRawJsonError('')
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
                <button
                  type="button"
                  className="processing-json-btn"
                  onClick={handleCopyJson}
                >
                  {copied ? 'Copied!' : 'Copy JSON'}
                </button>
              </div>
            </div>

            {rawJsonError ? (
              <p className="create-form-submit-error" role="alert">
                {rawJsonError}
              </p>
            ) : null}

            {isRawJsonMode ? (
              <textarea
                className="processing-json-editor"
                value={rawJsonText}
                onChange={(e) => setRawJsonText(e.target.value)}
                spellCheck={false}
                aria-label="Edit processing spec JSON"
              />
            ) : (
              <pre className="processing-json-pre">
                <code>{formattedJson}</code>
              </pre>
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
