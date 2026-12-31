import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { LearnerFormRenderer } from '../../components/forms/LearnerFormRenderer'
import { ProcessingSpecTab } from '../../components/forms/ProcessingSpecTab'
import {
  createNewSurveyFormVersion,
  fetchBankQuestions,
  fetchFormQuestions,
  fetchLabs,
  fetchProcessingSpec,
  fetchQuestionBanksForWizard,
  fetchSurveyForm,
  fetchSurveyFormRenderPayload,
  fetchSurveyScopeOptions,
  publishSurveyForm,
  saveFormQuestions,
  saveProcessingSpec,
  updateSurveyForm,
} from '../../services/surveyFormService'
import './CreateSurveyFormPage.css'
import './SurveyFormsPage.css'
import './SurveyFormDetailPage.css'

const QUESTION_TYPE_LABELS = {
  LINEAR_SCALE: 'Linear scale',
  PARAGRAPH: 'Paragraph',
  SHORT_TEXT: 'Short text',
  EMAIL: 'Email',
  MCQ: 'Multiple choice',
  CHECKBOX: 'Checkboxes',
  DROPDOWN: 'Dropdown',
  GRID: 'Multiple-choice grid',
}

function nameOf(list, id) {
  return list.find((item) => item.id === id)?.name ?? ''
}

function toOptionObjects(list) {
  if (!Array.isArray(list)) return []
  return list.map((item) =>
    typeof item === 'string'
      ? { label: item, value: item.slice(0, 50) }
      : item,
  )
}

function toRenderQuestion(q, renderMatch, bankMatch) {
  const effectiveText =
    q.rewordedText?.trim() || q.originalText || bankMatch?.question || ''
  const bankScaleConfig =
    bankMatch && bankMatch.min != null && bankMatch.max != null
      ? {
          min: Number(bankMatch.min),
          max: Number(bankMatch.max),
          minLabel: bankMatch.minLabel ?? '',
          maxLabel: bankMatch.maxLabel ?? '',
        }
      : bankMatch?.scaleConfig ?? null

  return {
    formQuestionId: q.formQuestionId ?? q.questionId,
    questionId: q.questionId,
    code: q.code,
    type: q.type,
    nps: q.nps,
    required: q.isRequired,
    text: effectiveText,
    scaleConfig: renderMatch?.scaleConfig ?? bankScaleConfig,
    options:
      renderMatch?.options ??
      (q.type === 'GRID' ? [] : toOptionObjects(bankMatch?.options)),
    gridRows: renderMatch?.gridRows ?? toOptionObjects(bankMatch?.gridRows),
    gridColumns:
      renderMatch?.gridColumns ??
      (q.type === 'GRID'
        ? toOptionObjects(bankMatch?.gridColumns ?? bankMatch?.options)
        : []),
  }
}

/**
 * Dedicated form builder page matching the prototype's #builder view:
 * left column edits form details & question mappings with instant live preview,
 * right column shows Live preview, Processing spec, and JSON.
 */
export function SurveyFormBuilderPage() {
  const { formId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const [form, setForm] = useState(null)
  const [options, setOptions] = useState(null)
  const [labs, setLabs] = useState([])
  const [questions, setQuestions] = useState([])
  const [renderPayload, setRenderPayload] = useState(null)
  const [processingSpec, setProcessingSpec] = useState(null)
  const [liveProcessingSpec, setLiveProcessingSpec] = useState(null)

  const [banks, setBanks] = useState([])
  const [selectedBankId, setSelectedBankId] = useState('')
  const [bankQuestions, setBankQuestions] = useState([])
  const [isLoadingBank, setIsLoadingBank] = useState(false)

  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notice, setNotice] = useState(location.state?.notice ?? '')
  const [actionError, setActionError] = useState('')

  const [draftName, setDraftName] = useState('')
  const [draftDescription, setDraftDescription] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isDirty, setIsDirty] = useState(false)

  const [isSaving, setIsSaving] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [isCreatingVersion, setIsCreatingVersion] = useState(false)

  const [rightTab, setRightTab] = useState('preview')
  const [isLearnerPreviewOpen, setIsLearnerPreviewOpen] = useState(false)
  const [copiedJson, setCopiedJson] = useState(false)

  const loadBankItems = useCallback(async (bankId) => {
    if (!bankId) return
    setSelectedBankId(String(bankId))
    setIsLoadingBank(true)
    try {
      const list = await fetchBankQuestions(bankId)
      setBankQuestions(list)
    } catch {
      setBankQuestions([])
    } finally {
      setIsLoadingBank(false)
    }
  }, [])

  const refreshPreviewAndSpec = useCallback(async () => {
    try {
      const [render, spec] = await Promise.all([
        fetchSurveyFormRenderPayload(formId),
        fetchProcessingSpec(formId),
      ])
      setRenderPayload(render)
      setProcessingSpec(spec)
      setLiveProcessingSpec(spec)
    } catch {
      // Non-fatal: individual tabs show empty state if unavailable.
    }
  }, [formId])

  const loadBuilder = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const loadedForm = await fetchSurveyForm(formId)
      const [
        loadedOptions,
        loadedLabs,
        loadedQuestions,
        render,
        spec,
        { banks: loadedBanks },
      ] = await Promise.all([
        fetchSurveyScopeOptions(),
        fetchLabs({
          coeId: loadedForm.coeId,
          labTypeId: loadedForm.labTypeId,
          academicYearId: loadedForm.academicYearId,
          semesterId: loadedForm.semesterId,
        }),
        fetchFormQuestions(formId),
        fetchSurveyFormRenderPayload(formId).catch(() => null),
        fetchProcessingSpec(formId).catch(() => null),
        fetchQuestionBanksForWizard().catch(() => ({ banks: [] })),
      ])

      setForm(loadedForm)
      setDraftName(loadedForm.name)
      setDraftDescription(loadedForm.description ?? '')
      setOptions(loadedOptions)
      setLabs(loadedLabs)
      setQuestions(loadedQuestions)
      setRenderPayload(render)
      setProcessingSpec(spec)
      setLiveProcessingSpec(spec)
      setBanks(loadedBanks)
      setIsDirty(false)

      const defaultBankId =
        loadedQuestions[0]?.bankId ?? loadedBanks[0]?.id ?? ''
      if (defaultBankId) {
        loadBankItems(defaultBankId)
      }
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to load form builder.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [formId, loadBankItems])

  useEffect(() => {
    loadBuilder()
  }, [loadBuilder])

  const renderByQuestionId = useMemo(() => {
    const map = new Map()
    ;(renderPayload?.questions ?? []).forEach((q) => {
      map.set(Number(q.questionId ?? q.formQuestionId), q)
    })
    return map
  }, [renderPayload])

  const bankByQuestionId = useMemo(() => {
    const map = new Map()
    bankQuestions.forEach((q) => {
      map.set(Number(q.id), q)
    })
    return map
  }, [bankQuestions])

  const liveRenderPayload = useMemo(() => {
    if (!form) return null
    return {
      ...(renderPayload ?? {}),
      formId: form.id,
      name: draftName.trim() || form.name,
      description: draftDescription.trim(),
      coeName:
        renderPayload?.coeName || nameOf(options?.coes ?? [], form.coeId),
      labTypeName:
        renderPayload?.labTypeName ||
        nameOf(options?.labTypes ?? [], form.labTypeId),
      academicYearLabel:
        renderPayload?.academicYearLabel ||
        nameOf(options?.academicYears ?? [], form.academicYearId),
      semesterName:
        renderPayload?.semesterName ||
        nameOf(options?.semesters ?? [], form.semesterId),
      questions: questions.map((q) =>
        toRenderQuestion(
          q,
          renderByQuestionId.get(Number(q.questionId)),
          bankByQuestionId.get(Number(q.questionId)),
        ),
      ),
    }
  }, [
    bankByQuestionId,
    draftDescription,
    draftName,
    form,
    options,
    questions,
    renderByQuestionId,
    renderPayload,
  ])

  const isDraft = form?.status === 'DRAFT'
  const canEditMeta = Boolean(form && form.status !== 'RETIRED')
  const isStructureLocked = Boolean(
    form && (form.status === 'ACTIVE' || form.status === 'RETIRED'),
  )

  const updateQuestionAt = (index, changes) => {
    setQuestions((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...changes } : item)),
    )
    setIsDirty(true)
    setNotice('')
    setActionError('')
  }

  const moveQuestion = (index, direction) => {
    const target = index + direction
    if (target < 0 || target >= questions.length) return
    setQuestions((prev) => {
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
    setSelectedIndex(target)
    setIsDirty(true)
    setNotice('')
    setActionError('')
  }

  const removeQuestion = (index) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index))
    setSelectedIndex((prev) => Math.max(0, prev - 1))
    setIsDirty(true)
    setNotice('')
    setActionError('')
  }

  const addQuestionFromBank = (questionIdStr) => {
    if (!questionIdStr) return
    const q = bankQuestions.find((item) => String(item.id) === String(questionIdStr))
    if (!q) return

    const mappedType =
      Object.entries(QUESTION_TYPE_LABELS).find(
        ([, label]) => label.toLowerCase() === String(q.type).toLowerCase(),
      )?.[0] ?? q.type

    setQuestions((prev) => [
      ...prev,
      {
        formQuestionId: null,
        formId: form?.id ?? null,
        questionId: q.id,
        parentFormQuestionId: null,
        bankId: Number(selectedBankId) || null,
        code: q.code,
        originalText: q.question,
        rewordedText: '',
        effectiveText: q.question,
        type: mappedType,
        typeLabel: QUESTION_TYPE_LABELS[mappedType] ?? q.type,
        nps: Boolean(q.nps),
        sortOrder: prev.length,
        isRequired: true,
      },
    ])
    setSelectedIndex(questions.length)
    setIsDirty(true)
    setNotice(`Added "${q.code}" from the bank.`)
    setActionError('')
  }

  const saveAllChanges = async () => {
    if (!form || form.status === 'RETIRED') return false
    const trimmedName = draftName.trim()
    if (!trimmedName) {
      setActionError('Survey name is required.')
      return false
    }
    if (isDraft && questions.length === 0) {
      setActionError('A form needs at least one question.')
      return false
    }

    setIsSaving(true)
    setActionError('')
    setNotice('')
    try {
      const metaChanges = {}
      if (trimmedName !== form.name) metaChanges.name = trimmedName
      if (draftDescription.trim() !== (form.description ?? '')) {
        metaChanges.description = draftDescription.trim()
      }

      let updatedForm = form
      if (Object.keys(metaChanges).length > 0) {
        updatedForm = await updateSurveyForm(form.id, metaChanges)
        setForm(updatedForm)
      }

      let latestQuestions = questions
      if (isDraft) {
        const savedQuestions = await saveFormQuestions(form.id, questions)
        setQuestions(savedQuestions)
        latestQuestions = savedQuestions
      }

      if (liveProcessingSpec?.fields?.length > 0) {
        const enrichedFields = liveProcessingSpec.fields
          .map((field) => {
            const match = latestQuestions.find(
              (q) =>
                (field.questionId != null && q.questionId === field.questionId) ||
                (field.questionCode &&
                  q.code &&
                  q.code.toLowerCase() === field.questionCode.toLowerCase()),
            )
            if (!match) return null
            return match.formQuestionId != null
              ? { ...field, formQuestionId: match.formQuestionId }
              : field
          })
          .filter(Boolean)
        if (enrichedFields.length > 0) {
          const savedSpec = await saveProcessingSpec(form.id, {
            ...liveProcessingSpec,
            fields: enrichedFields,
          })
          setProcessingSpec(savedSpec)
          setLiveProcessingSpec(savedSpec)
        }
      }

      setIsDirty(false)
      await refreshPreviewAndSpec()
      setNotice('Draft saved.')
      return true
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Failed to save draft.',
      )
      return false
    } finally {
      setIsSaving(false)
    }
  }

  const handleMarkReady = async () => {
    if (!form || !isDraft || isPublishing) return
    if (questions.length === 0) {
      setActionError('Add at least one question before publishing.')
      return
    }
    const ok = await saveAllChanges()
    if (!ok) return
    setIsPublishing(true)
    setActionError('')
    const hasSingleNpsScale =
      questions.filter((q) => q.nps && q.type === 'LINEAR_SCALE').length === 1
    try {
      const published = await publishSurveyForm(form.id, hasSingleNpsScale)
      navigate(`/survey-forms/${published.id}`)
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Failed to publish the survey form.',
      )
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setIsPublishing(false)
    }
  }

  const handleCreateVersion = async () => {
    if (!form || form.status === 'RETIRED' || isCreatingVersion) return
    setIsCreatingVersion(true)
    setActionError('')
    try {
      const created = await createNewSurveyFormVersion(form.id)
      navigate(`/survey-forms/${created.id}/builder`, {
        state: {
          notice: `Saved draft v${created.version} from v${form.version}.`,
        },
      })
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Failed to create new version.',
      )
    } finally {
      setIsCreatingVersion(false)
    }
  }

  const handleCopyJson = async () => {
    const specToCopy = liveProcessingSpec ?? processingSpec ?? { formCode: '', fields: [] }
    try {
      await navigator.clipboard.writeText(JSON.stringify(specToCopy, null, 2))
      setCopiedJson(true)
      setTimeout(() => setCopiedJson(false), 2000)
    } catch {
      // Ignore clipboard errors.
    }
  }

  const breadcrumb = (
    <nav className="create-form-breadcrumb" aria-label="Breadcrumb">
      <Link to="/survey-forms" className="create-form-breadcrumb-link">
        Survey forms
      </Link>
      <span aria-hidden="true">/</span>
      <Link to={`/survey-forms/${formId}`} className="create-form-breadcrumb-link">
        {form?.name ?? 'Survey'}
      </Link>
      <span aria-hidden="true">/</span>
      <span>Form</span>
    </nav>
  )

  if (isLoading) {
    return (
      <>
        {breadcrumb}
        <section className="survey-state-card" aria-busy="true">
          <p className="survey-state-text">Loading form builder...</p>
        </section>
      </>
    )
  }

  if (loadError || !form || !options) {
    return (
      <>
        {breadcrumb}
        <section className="survey-state-card" role="alert">
          <p className="survey-state-error">{loadError}</p>
          <div className="form-detail-actions">
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={loadBuilder}
            >
              Retry
            </button>
            <Link
              to={`/survey-forms/${formId}`}
              className="page-action-button page-action-button--primary"
            >
              Back to survey
            </Link>
          </div>
        </section>
      </>
    )
  }

  const usedQuestionIds = new Set(questions.map((q) => Number(q.questionId)))
  const availableBankQuestions = bankQuestions.filter(
    (q) => !usedQuestionIds.has(Number(q.id)),
  )
  const activeBank = banks.find((b) => String(b.id) === String(selectedBankId))

  return (
    <>
      {breadcrumb}

      <header className="form-detail-header">
        <div>
          <h1 className="form-detail-title">Survey form</h1>
          <div className="form-detail-chips">
            <span className="form-detail-chip">
              {nameOf(options.coes, form.coeId) || `CoE #${form.coeId}`}
            </span>
            <span className="form-detail-chip">
              {nameOf(options.labTypes, form.labTypeId)}
            </span>
            <span className="form-detail-chip">
              AY {nameOf(options.academicYears, form.academicYearId)}
            </span>
            <span className="form-detail-chip">
              {nameOf(options.semesters, form.semesterId)}
            </span>
          </div>
        </div>

        <div className="form-detail-header-actions">
          <span className="survey-form-version">v{form.version}</span>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={() => setIsLearnerPreviewOpen(true)}
            disabled={!liveRenderPayload}
          >
            Preview as learner
          </button>
          {isDraft ? (
            <>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={saveAllChanges}
                disabled={isSaving}
              >
                {isSaving ? 'Saving...' : 'Save draft'}
              </button>
              <button
                type="button"
                className="page-action-button page-action-button--primary"
                onClick={handleMarkReady}
                disabled={isPublishing || isSaving}
              >
                {isPublishing ? 'Publishing...' : 'Mark ready for wave 1'}
              </button>
            </>
          ) : form.status === 'ACTIVE' ? (
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              onClick={handleCreateVersion}
              disabled={isCreatingVersion}
            >
              {isCreatingVersion ? 'Creating...' : `Save as v${form.version + 1}`}
            </button>
          ) : null}
        </div>
      </header>

      {notice ? (
        <div className="create-form-info-banner" role="status">
          {notice}
        </div>
      ) : null}

      {actionError ? (
        <div className="form-detail-error-banner" role="alert">
          {actionError}
        </div>
      ) : null}

      {isStructureLocked ? (
        <section
          className={`form-lock-bar ${
            form.status === 'RETIRED'
              ? 'form-lock-bar--retired'
              : 'form-lock-bar--active'
          }`}
          role="region"
          aria-label="Form lock status"
        >
          <div className="form-lock-bar-text">
            <strong>
              {form.status === 'RETIRED'
                ? `Form v${form.version} is retired (read-only).`
                : `Form v${form.version} is locked for comparison.`}
            </strong>
            <span>
              {form.status === 'RETIRED'
                ? 'All fields and question mappings are disabled for retired versions.'
                : 'Question types, options, scales, and ordering cannot change after publish. Saving creates a new version that keeps every mapping.'}
            </span>
          </div>
        </section>
      ) : null}

      <section className="create-form-card" style={{ marginBottom: '16px' }}>
        <div className="form-builder-meta-grid">
          <div className="create-form-field">
            <label className="create-form-label" htmlFor="b-name">
              Survey name
            </label>
            <input
              id="b-name"
              type="text"
              className="create-form-control"
              value={draftName}
              onChange={(e) => {
                setDraftName(e.target.value)
                setIsDirty(true)
              }}
              disabled={!canEditMeta}
            />
          </div>
          <div className="create-form-field">
            <label className="create-form-label" htmlFor="b-desc">
              Description shown to learners
            </label>
            <input
              id="b-desc"
              type="text"
              className="create-form-control"
              value={draftDescription}
              onChange={(e) => {
                setDraftDescription(e.target.value)
                setIsDirty(true)
              }}
              disabled={!canEditMeta}
            />
          </div>
        </div>
      </section>

      <div className="form-builder-grid">
        <div className="form-builder-left">
          {questions.length === 0 ? (
            <section className="create-form-card">
              <p className="survey-state-text">
                No questions in this form yet. Add a question from the bank below.
              </p>
            </section>
          ) : (
            <ol className="form-questions-list">
              {questions.map((q, index) => {
                const renderInfo =
                  liveRenderPayload?.questions?.[index] ??
                  renderByQuestionId.get(Number(q.questionId))
                const scaleInfo = renderInfo?.scaleConfig
                const optionsInfo = renderInfo?.options
                const gridRowsInfo = renderInfo?.gridRows
                const gridColsInfo = renderInfo?.gridColumns

                return (
                  <li
                    key={`${q.questionId}-${index}`}
                    className={`form-question-card ${
                      selectedIndex === index ? 'form-question-card--selected' : ''
                    }`}
                    onClick={() => setSelectedIndex(index)}
                  >
                    <div className="form-question-top">
                      <span className="form-question-code">
                        FQ{index + 1} → {q.code}
                      </span>
                      {q.nps ? (
                        <span className="create-form-question-badge create-form-question-badge--nps">
                          NPS
                        </span>
                      ) : null}
                      <span className="create-form-question-badge">{q.typeLabel}</span>
                      {isDraft ? (
                        <span className="form-question-actions">
                          <button
                            type="button"
                            className="form-question-button"
                            onClick={(e) => {
                              e.stopPropagation()
                              moveQuestion(index, -1)
                            }}
                            disabled={index === 0}
                            aria-label={`Move ${q.code} up`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="form-question-button"
                            onClick={(e) => {
                              e.stopPropagation()
                              moveQuestion(index, 1)
                            }}
                            disabled={index === questions.length - 1}
                            aria-label={`Move ${q.code} down`}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="form-question-button form-question-button--danger"
                            onClick={(e) => {
                              e.stopPropagation()
                              removeQuestion(index)
                            }}
                          >
                            Delete
                          </button>
                        </span>
                      ) : null}
                    </div>

                    <label className="create-form-label" htmlFor={`fq-text-${index}`}>
                      Question
                    </label>
                    <input
                      id={`fq-text-${index}`}
                      type="text"
                      className="create-form-control"
                      value={q.rewordedText || q.originalText}
                      maxLength={1000}
                      disabled={!isDraft}
                      onChange={(e) =>
                        updateQuestionAt(index, { rewordedText: e.target.value })
                      }
                    />

                    {scaleInfo ? (
                      <div className="form-question-hint">
                        Scale: {scaleInfo.min}–{scaleInfo.max} ({scaleInfo.minLabel} →{' '}
                        {scaleInfo.maxLabel})
                      </div>
                    ) : optionsInfo?.length ? (
                      <div className="form-question-hint">
                        Options: {optionsInfo.map((o) => o.label).join(', ')}
                      </div>
                    ) : gridRowsInfo?.length ? (
                      <div className="form-question-hint">
                        Grid: {gridRowsInfo.length} rows ×{' '}
                        {gridColsInfo?.map((c) => c.label).join(' / ')}
                      </div>
                    ) : null}

                    <label className="form-question-required">
                      <input
                        type="checkbox"
                        checked={q.isRequired}
                        disabled={!isDraft}
                        onChange={(e) =>
                          updateQuestionAt(index, { isRequired: e.target.checked })
                        }
                      />
                      Required
                    </label>
                  </li>
                )
              })}
            </ol>
          )}

          {isDraft ? (
            <section className="create-form-card form-builder-add-bar">
              <div className="form-builder-add-header">
                <span className="form-preview-subtitle">
                  Add from {activeBank?.name ?? 'Question bank'}
                </span>
                {banks.length > 1 ? (
                  <select
                    aria-label="Select question bank"
                    className="create-form-control form-builder-bank-select"
                    value={selectedBankId}
                    onChange={(e) => loadBankItems(e.target.value)}
                  >
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
              <select
                id="b-bank"
                aria-label="Add question from bank"
                className="create-form-control"
                value=""
                disabled={isLoadingBank || availableBankQuestions.length === 0}
                onChange={(e) => addQuestionFromBank(e.target.value)}
              >
                <option value="">
                  {isLoadingBank
                    ? 'Loading questions...'
                    : availableBankQuestions.length === 0
                      ? 'All questions from this bank are already added'
                      : 'Choose a question…'}
                </option>
                {availableBankQuestions.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.question.slice(0, 70)}
                  </option>
                ))}
              </select>
            </section>
          ) : null}

          <p className="form-builder-bank-note">
            New questions go into the bank first, on the{' '}
            <Link to="/question-banks">Question banks</Link> page, so every form
            maps to a bank question.
          </p>
        </div>

        <aside className="create-form-card form-builder-right">
          <div className="form-detail-tabs" role="tablist" aria-label="Builder preview">
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'preview'}
              className={`form-detail-tab ${rightTab === 'preview' ? 'form-detail-tab--active' : ''}`}
              onClick={() => setRightTab('preview')}
            >
              Live preview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'process'}
              className={`form-detail-tab ${rightTab === 'process' ? 'form-detail-tab--active' : ''}`}
              onClick={() => setRightTab('process')}
            >
              Processing
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'json'}
              className={`form-detail-tab ${rightTab === 'json' ? 'form-detail-tab--active' : ''}`}
              onClick={() => setRightTab('json')}
            >
              JSON
            </button>
          </div>

          {rightTab === 'preview' ? (
            <div className="form-preview-canvas">
              <LearnerFormRenderer payload={liveRenderPayload} previewMode compact />
            </div>
          ) : null}

          <div style={{ display: rightTab === 'process' ? undefined : 'none' }}>
            <ProcessingSpecTab
              formId={form.id}
              formStatus={form.status}
              questions={liveRenderPayload?.questions ?? []}
              spec={processingSpec}
              isLoading={false}
              error=""
              onReload={refreshPreviewAndSpec}
              onSpecSaved={(saved) => {
                setProcessingSpec(saved)
                setLiveProcessingSpec(saved)
              }}
              onLiveSpecChange={setLiveProcessingSpec}
              hideFooterSave
            />
          </div>

          {rightTab === 'json' ? (
            <div>
              <div className="form-preview-toolbar" style={{ marginBottom: '8px' }}>
                <span className="form-preview-subtitle">
                  Stored with the form as its processing spec
                </span>
                <button
                  type="button"
                  className="page-action-button page-action-button--secondary"
                  onClick={handleCopyJson}
                >
                  {copiedJson ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="form-builder-json">
                {JSON.stringify(
                  liveProcessingSpec ?? processingSpec ?? { formCode: '', fields: [] },
                  null,
                  2,
                )}
              </pre>
            </div>
          ) : null}
        </aside>
      </div>

      {isLearnerPreviewOpen ? (
        <div
          className="learner-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Preview as learner"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsLearnerPreviewOpen(false)
            }
          }}
        >
          <div className="learner-preview-modal">
            <div className="learner-preview-topbar">
              <div className="learner-preview-topbar-info">
                <span className="learner-preview-badge">Preview as learner</span>
                <span className="learner-preview-hint">
                  Submit is disabled in preview mode.
                </span>
              </div>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={() => setIsLearnerPreviewOpen(false)}
              >
                Close preview
              </button>
            </div>
            <div className="learner-preview-body">
              <LearnerFormRenderer
                payload={liveRenderPayload}
                labCode={labs[0]?.code ?? ''}
                previewMode
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
