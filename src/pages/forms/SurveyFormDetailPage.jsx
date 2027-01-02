import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  createNewSurveyFormVersion,
  fetchFormAssignments,
  fetchFormQuestions,
  fetchLabs,
  fetchProcessingSpec,
  fetchSurveyForm,
  fetchSurveyFormRenderPayload,
  fetchSurveyFormVersions,
  fetchSurveyScopeOptions,
  publishSurveyForm,
  retireSurveyForm,
} from '../../services/surveyFormService'
import { LearnerFormRenderer } from '../../components/forms/LearnerFormRenderer'
import LabAssignmentTab from '../../components/forms/LabAssignmentTab'
import { useAuth } from '../../hooks/useAuth'
import { createFormWave, listFormWaves } from '../../services/waveService'
import './CreateSurveyFormPage.css'
import './SurveyFormsPage.css'
import './SurveyFormDetailPage.css'

const TABS = [
  { id: 'waves', label: 'Waves' },
  { id: 'assignment', label: 'Lab assignment' },
  { id: 'mapping', label: 'Form and mapping' },
  { id: 'labs', label: 'Labs' },
]

const STATUS_LABELS = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  RETIRED: 'Retired',
}

const WAVE_STATUS_LABELS = {
  DRAFT: { label: 'Draft', tone: 'amber' },
  SCHEDULED: { label: 'Scheduled', tone: 'amber' },
  ACTIVE: { label: 'Open', tone: 'green' },
  ON_HOLD: { label: 'On hold', tone: 'amber' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
}

const ROSTER_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function parseStudentRosterCsv(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV file is empty.'] }
  }

  const rows = []
  const errors = []
  const seenIds = new Set()
  const seenEmails = new Set()

  lines.forEach((line, idx) => {
    const parts = line.split(',').map((cell) => cell.trim())
    if (idx === 0 && /student/i.test(parts[0]) && /email/i.test(parts[2] ?? '')) {
      return
    }
    const [studentId = '', name = '', email = '', labCode = ''] = parts
    const rowNum = idx + 1
    if (!studentId || !name || !email) {
      errors.push(`Row ${rowNum}: studentId, name, and email are required.`)
      return
    }
    if (!ROSTER_EMAIL_RE.test(email)) {
      errors.push(`Row ${rowNum}: invalid email "${email}".`)
      return
    }
    const idKey = studentId.toLowerCase()
    const emailKey = email.toLowerCase()
    if (seenIds.has(idKey) || seenEmails.has(emailKey)) {
      errors.push(`Row ${rowNum}: duplicate studentId or email (${studentId}).`)
      return
    }
    seenIds.add(idKey)
    seenEmails.add(emailKey)
    rows.push({ studentId, name, email, labCode })
  })

  return { rows, errors }
}

function defaultWaveDates() {
  const today = new Date()
  const end = new Date(today)
  end.setDate(today.getDate() + 14)
  const iso = (d) => d.toISOString().slice(0, 10)
  return { start: iso(today), end: iso(end) }
}

function nameOf(list, id) {
  return list.find((item) => item.id === id)?.name ?? ''
}

/**
 * Shows one survey form with the details the backend returns today.
 */
export function SurveyFormDetailPage() {
  const { formId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()

  const rawTab = searchParams.get('tab')
  const normalizedTab = rawTab === 'assign' ? 'assignment' : rawTab
  const initialTab = TABS.some((t) => t.id === normalizedTab)
    ? normalizedTab
    : 'waves'

  const [form, setForm] = useState(null)
  const [options, setOptions] = useState(null)
  const [labs, setLabs] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState(initialTab)
  const [notice, setNotice] = useState(location.state?.notice ?? '')

  const [isEditing, setIsEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftDescription, setDraftDescription] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const [renderPayload, setRenderPayload] = useState(null)
  const [isRenderLoading, setIsRenderLoading] = useState(false)
  const [renderError, setRenderError] = useState('')
  const [isLearnerPreviewOpen, setIsLearnerPreviewOpen] = useState(false)

  const [versions, setVersions] = useState([])
  const [isVersionsLoading, setIsVersionsLoading] = useState(false)
  const [versionsError, setVersionsError] = useState('')
  const [isCreatingVersion, setIsCreatingVersion] = useState(false)
  const [versionActionError, setVersionActionError] = useState('')
  const [isPublishing, setIsPublishing] = useState(false)
  const [isRetiring, setIsRetiring] = useState(false)
  const [lifecycleError, setLifecycleError] = useState('')

  const [processingSpec, setProcessingSpec] = useState(null)
  const [isProcessingLoading, setIsProcessingLoading] = useState(false)
  const [processingError, setProcessingError] = useState('')

  const [assignments, setAssignments] = useState([])
  const [isAssignmentsLoading, setIsAssignmentsLoading] = useState(false)
  const [assignmentsError, setAssignmentsError] = useState('')

  const [formQuestions, setFormQuestions] = useState([])
  const [isFormQuestionsLoading, setIsFormQuestionsLoading] = useState(false)
  const [formQuestionsError, setFormQuestionsError] = useState('')

  const [waves, setWaves] = useState([])
  const [isReleaseOpen, setIsReleaseOpen] = useState(false)
  const [releaseStart, setReleaseStart] = useState(() => defaultWaveDates().start)
  const [releaseEnd, setReleaseEnd] = useState(() => defaultWaveDates().end)
  const [releaseLabIds, setReleaseLabIds] = useState([])
  const [rosterRows, setRosterRows] = useState([])
  const [rosterErrors, setRosterErrors] = useState([])
  const [releaseError, setReleaseError] = useState('')

  const reloadWaves = useCallback(() => {
    setWaves(listFormWaves(formId))
  }, [formId])

  useEffect(() => {
    reloadWaves()
  }, [reloadWaves])

  const loadFormQuestions = useCallback(async () => {
    setIsFormQuestionsLoading(true)
    setFormQuestionsError('')
    try {
      const list = await fetchFormQuestions(formId)
      setFormQuestions(list)
    } catch (error) {
      setFormQuestionsError(
        error instanceof Error
          ? error.message
          : 'Unable to load form questions.',
      )
    } finally {
      setIsFormQuestionsLoading(false)
    }
  }, [formId])

  const loadAssignments = useCallback(async () => {
    setIsAssignmentsLoading(true)
    setAssignmentsError('')
    try {
      const list = await fetchFormAssignments(formId)
      setAssignments(list)
    } catch (error) {
      setAssignmentsError(
        error instanceof Error
          ? error.message
          : 'Unable to load lab assignments.',
      )
    } finally {
      setIsAssignmentsLoading(false)
    }
  }, [formId])

  const loadRenderPayload = useCallback(async () => {
    setIsRenderLoading(true)
    setRenderError('')
    try {
      const payload = await fetchSurveyFormRenderPayload(formId)
      setRenderPayload(payload)
    } catch (error) {
      setRenderError(
        error instanceof Error
          ? error.message
          : 'Unable to load the form preview.',
      )
    } finally {
      setIsRenderLoading(false)
    }
  }, [formId])

  const loadVersions = useCallback(async () => {
    setIsVersionsLoading(true)
    setVersionsError('')
    try {
      const list = await fetchSurveyFormVersions(formId)
      setVersions(list)
    } catch (error) {
      setVersionsError(
        error instanceof Error
          ? error.message
          : 'Unable to load version history.',
      )
    } finally {
      setIsVersionsLoading(false)
    }
  }, [formId])

  const loadProcessingSpec = useCallback(async () => {
    setIsProcessingLoading(true)
    setProcessingError('')
    try {
      const spec = await fetchProcessingSpec(formId)
      setProcessingSpec(spec)
    } catch (error) {
      setProcessingError(
        error instanceof Error
          ? error.message
          : 'Unable to load processing spec.',
      )
    } finally {
      setIsProcessingLoading(false)
    }
  }, [formId])

  const loadForm = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')

    try {
      const loadedForm = await fetchSurveyForm(formId)
      const [loadedOptions, loadedLabs] = await Promise.all([
        fetchSurveyScopeOptions(),
        fetchLabs({
          coeId: loadedForm.coeId,
          labTypeId: loadedForm.labTypeId,
          academicYearId: loadedForm.academicYearId,
          semesterId: loadedForm.semesterId,
        }),
      ])
      setForm(loadedForm)
      setOptions(loadedOptions)
      setLabs(loadedLabs)
      loadRenderPayload()
      loadVersions()
      loadProcessingSpec()
      loadAssignments()
      loadFormQuestions()
    } catch (error) {
      if (error?.status === 404) {
        setLoadError('This survey form was not found.')
      } else if (error?.status === 403) {
        setLoadError('You do not have access to this survey form.')
      } else {
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load the survey form.',
        )
      }
    } finally {
      setIsLoading(false)
    }
  }, [formId, loadAssignments, loadFormQuestions, loadProcessingSpec, loadRenderPayload, loadVersions])

  useEffect(() => {
    loadForm()
  }, [loadForm])

  useEffect(() => {
    if (!isLearnerPreviewOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsLearnerPreviewOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isLearnerPreviewOpen])

  const learnerCount = useMemo(
    () => labs.reduce((sum, lab) => sum + lab.learnerCount, 0),
    [labs],
  )

  const startEditing = () => {
    setDraftName(form.name)
    setDraftDescription(form.description)
    setSaveError('')
    setFieldErrors({})
    setNotice('')
    setIsEditing(true)
  }

  const handleSave = async (event) => {
    event.preventDefault()

    const name = draftName.trim()
    if (!name) {
      setSaveError('Survey form name is required.')
      return
    }
    if (name.length > 200) {
      setSaveError('Form name must not exceed 200 characters.')
      return
    }

    const changes = {}
    if (name !== form.name) changes.name = name
    if (draftDescription.trim() !== form.description) {
      changes.description = draftDescription.trim()
    }
    if (Object.keys(changes).length === 0) {
      setIsEditing(false)
      return
    }

    setIsSaving(true)
    setSaveError('')
    setFieldErrors({})

    try {
      const updated = await updateSurveyForm(form.id, changes)
      setForm(updated)
      setIsEditing(false)
      setNotice('Survey form updated.')
      loadRenderPayload()
    } catch (error) {
      setFieldErrors(error?.fieldErrors ?? {})
      setSaveError(
        error instanceof Error ? error.message : 'Failed to update the form.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleCreateNewVersion = async () => {
    if (!form || form.status === 'RETIRED' || isCreatingVersion) return
    setIsCreatingVersion(true)
    setVersionActionError('')

    try {
      const created = await createNewSurveyFormVersion(form.id)
      navigate(`/survey-forms/${created.id}`, {
        state: {
          notice: `Saved draft v${created.version} from v${form.version}.`,
        },
      })
    } catch (error) {
      setVersionActionError(
        error instanceof Error
          ? error.message
          : 'Failed to create a new form version.',
      )
    } finally {
      setIsCreatingVersion(false)
    }
  }

  const handlePublishForm = async () => {
    if (!form || form.status !== 'DRAFT' || isPublishing) return
    setIsPublishing(true)
    setLifecycleError('')

    try {
      const published = await publishSurveyForm(form.id)
      setForm(published)
      setNotice('Survey form published. It is now ACTIVE and can be assigned to labs.')
      loadVersions()
      loadRenderPayload()
    } catch (error) {
      setLifecycleError(
        error instanceof Error ? error.message : 'Failed to publish the survey form.',
      )
    } finally {
      setIsPublishing(false)
    }
  }

  const handleRetireForm = async () => {
    if (!form || form.status !== 'ACTIVE' || isRetiring) return
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Retire "${form.name}" (v${form.version})? Retired forms become read-only.`)
    ) {
      return
    }
    setIsRetiring(true)
    setLifecycleError('')

    try {
      const retired = await retireSurveyForm(form.id)
      setForm(retired)
      setIsEditing(false)
      setNotice(`Form v${retired.version} has been retired.`)
      loadVersions()
    } catch (error) {
      setLifecycleError(
        error instanceof Error ? error.message : 'Failed to retire the survey form.',
      )
    } finally {
      setIsRetiring(false)
    }
  }

  const breadcrumb = (
    <nav className="create-form-breadcrumb" aria-label="Breadcrumb">
      <Link to="/survey-forms" className="create-form-breadcrumb-link">
        Survey forms
      </Link>
      <span aria-hidden="true">/</span>
      <span>{form?.name ?? 'Form'}</span>
    </nav>
  )

  if (isLoading) {
    return (
      <>
        {breadcrumb}
        <section className="survey-state-card" aria-busy="true">
          <p className="survey-state-text">Loading survey form...</p>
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
              onClick={loadForm}
            >
              Retry
            </button>
            <Link
              to="/survey-forms"
              className="page-action-button page-action-button--primary"
            >
              Back to survey forms
            </Link>
          </div>
        </section>
      </>
    )
  }

  const assignedCount =
    assignments.length > 0 ? assignments.length : Number(form.assignedLabCount ?? 0)
  const assignedLabIdSet = new Set(
    assignments.map((item) => Number(item.labId)).filter((id) => !Number.isNaN(id)),
  )
  const assignedLabsList = labs.filter((lab) => assignedLabIdSet.has(Number(lab.id)))
  const assignedLearnersCount = assignedLabsList.reduce(
    (sum, lab) => sum + Number(lab.learnerCount ?? 0),
    0,
  )
  const releasedWaves = waves.filter((w) => w.status !== 'DRAFT')
  const totalWaveResponses = waves.reduce(
    (sum, w) => sum + Number(w.responsesCount ?? 0),
    0,
  )

  const headerStatus =
    form.status === 'RETIRED'
      ? { label: 'Retired', tone: 'amber' }
      : assignedCount > 0
        ? {
            label: `Assigned to ${assignedCount} ${assignedCount === 1 ? 'lab' : 'labs'}`,
            tone: 'green',
          }
        : form.status === 'ACTIVE'
          ? { label: 'Awaiting lab assignment', tone: 'amber' }
          : { label: 'Draft', tone: 'amber' }

  const canEdit = form.status !== 'RETIRED'
  const isStructureLocked = form.status === 'RETIRED' || releasedWaves.length > 0
  const scopeLabel = [
    nameOf(options.coes, form.coeId),
    nameOf(options.labTypes, form.labTypeId),
    nameOf(options.academicYears, form.academicYearId),
    nameOf(options.semesters, form.semesterId),
  ]
    .filter(Boolean)
    .join(' / ')

  const formatDate = (isoValue) => {
    if (!isoValue) return '–'
    const parsed = new Date(isoValue)
    if (Number.isNaN(parsed.getTime())) return '–'
    return parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <>
      {breadcrumb}

      <header className="form-detail-header">
        <div>
          <h1 className="form-detail-title">{form.name}</h1>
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
          {form.description ? (
            <p className="form-detail-description">{form.description}</p>
          ) : null}
        </div>

        <div className="form-detail-header-actions">
          <span
            className={`survey-status-pill survey-status-pill--${headerStatus.tone}`}
          >
            <span className="survey-status-dot" aria-hidden="true" />
            {headerStatus.label}
          </span>
          <span className="survey-form-version">Form v{form.version}</span>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={() => setIsLearnerPreviewOpen(true)}
          >
            Preview as learner
          </button>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={() => navigate(`/survey-forms/${form.id}/builder`)}
          >
            {form.status === 'DRAFT' ? 'Finish form' : 'Edit form'}
          </button>
          {form.status === 'DRAFT' ? (
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              onClick={handlePublishForm}
              disabled={isPublishing}
            >
              {isPublishing ? 'Publishing...' : 'Publish form'}
            </button>
          ) : null}
          {form.status === 'ACTIVE' ? (
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={handleRetireForm}
              disabled={isRetiring}
            >
              {isRetiring ? 'Retiring...' : 'Retire form'}
            </button>
          ) : null}
        </div>
      </header>

      {notice ? (
        <div className="create-form-info-banner" role="status">
          {notice}
        </div>
      ) : null}

      {lifecycleError ? (
        <div className="form-detail-error-banner" role="alert">
          {lifecycleError}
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
                : `Form v${form.version} is locked for structural edits.`}
            </strong>
            <span>
              {form.status === 'RETIRED'
                ? 'All fields and question mappings are disabled for retired versions.'
                : 'After wave release, deleting questions or changing question types, options, or scales is disabled to protect wave comparison.'}
            </span>
          </div>
          {canEdit ? (
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              onClick={handleCreateNewVersion}
              disabled={isCreatingVersion}
            >
              {isCreatingVersion ? 'Creating version...' : 'Save as new version'}
            </button>
          ) : null}
        </section>
      ) : null}

      {versionActionError ? (
        <p className="create-form-submit-error" role="alert">
          {versionActionError}
        </p>
      ) : null}

      {isEditing ? (
        <form className="create-form-card form-detail-edit" onSubmit={handleSave} noValidate>
          <h2 className="create-form-section-title">Edit form details</h2>
          <div className="create-form-field">
            <label className="create-form-label" htmlFor="detail-name">
              Survey name
            </label>
            <input
              id="detail-name"
              type="text"
              className="create-form-control"
              value={draftName}
              maxLength={200}
              onChange={(event) => setDraftName(event.target.value)}
              disabled={isSaving || !canEdit}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name ? (
              <span className="create-form-submit-error">{fieldErrors.name}</span>
            ) : null}
          </div>
          <div className="create-form-field">
            <label className="create-form-label" htmlFor="detail-description">
              Description shown to learners
            </label>
            <input
              id="detail-description"
              type="text"
              className="create-form-control"
              value={draftDescription}
              onChange={(event) => setDraftDescription(event.target.value)}
              disabled={isSaving || !canEdit}
            />
          </div>
          {saveError ? (
            <p className="create-form-submit-error" role="alert">
              {saveError}
            </p>
          ) : null}
          <div className="form-detail-actions">
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={() => setIsEditing(false)}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="page-action-button page-action-button--primary"
              disabled={isSaving}
            >
              {isSaving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </form>
      ) : null}

      <section className="form-detail-stats" aria-label="Form summary">
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Labs assigned</span>
          <strong className="form-detail-stat-value">
            {assignedCount}
            <span className="form-detail-stat-total"> / {labs.length}</span>
          </strong>
          <span className="form-detail-stat-note">
            {assignedLearnersCount} learners will get the form
          </span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Waves released</span>
          <strong className="form-detail-stat-value">{releasedWaves.length}</strong>
          <span className="form-detail-stat-note">
            {releasedWaves.length > 0
              ? `last on ${formatDate(releasedWaves[releasedWaves.length - 1].startDate)}`
              : 'none yet'}
          </span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Questions</span>
          <strong className="form-detail-stat-value">
            {formQuestions.length > 0
              ? formQuestions.length
              : renderPayload
                ? (renderPayload.questions?.length ?? 0)
                : 0}
          </strong>
          <span className="form-detail-stat-note">from question bank</span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Responses stored</span>
          <strong className="form-detail-stat-value">{totalWaveResponses}</strong>
          <span className="form-detail-stat-note">saved per lab, per wave</span>
        </div>
      </section>

      <div className="form-detail-tabs" role="tablist" aria-label="Form sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`form-detail-tab ${
              activeTab === tab.id ? 'form-detail-tab--active' : ''
            }`}
            onClick={() => {
              setActiveTab(tab.id)
              setSearchParams({ tab: tab.id }, { replace: true })
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="create-form-card" role="tabpanel">
        {activeTab === 'assignment' ? (
          <LabAssignmentTab
            form={form}
            scopeLabel={scopeLabel}
            labs={labs}
            assignments={assignments}
            loading={isAssignmentsLoading}
            error={assignmentsError}
            onRetry={loadAssignments}
            onPublishForm={handlePublishForm}
            isPublishing={isPublishing}
            onAssignmentsSaved={(updatedAssignments) => {
              setAssignments(updatedAssignments)
              setForm((prev) =>
                prev
                  ? { ...prev, assignedLabCount: updatedAssignments.length }
                  : prev,
              )
              loadVersions()
            }}
          />
        ) : activeTab === 'mapping' ? (
          <div className="form-mapping-grid">
            <div className="form-mapping-main">
              <div className="form-preview-toolbar">
                <div>
                  <h2 className="create-form-section-title">Question mapping</h2>
                  <p className="form-preview-subtitle">
                    Every wave answers the same mapped questions from the question bank.
                  </p>
                </div>
                <Link
                  to={`/survey-forms/${form.id}/builder`}
                  className="page-action-button page-action-button--secondary"
                >
                  {form.status === 'DRAFT' ? 'Edit questions in builder' : 'Open form builder'}
                </Link>
              </div>

              {isFormQuestionsLoading && formQuestions.length === 0 ? (
                <p className="survey-state-text">Loading mapped questions...</p>
              ) : formQuestionsError ? (
                <div className="form-preview-error" role="alert">
                  <p className="survey-state-error">{formQuestionsError}</p>
                  <button
                    type="button"
                    className="page-action-button page-action-button--secondary"
                    onClick={loadFormQuestions}
                  >
                    Retry
                  </button>
                </div>
              ) : formQuestions.length === 0 ? (
                <p className="survey-state-text">
                  No questions mapped yet.{' '}
                  <Link to={`/survey-forms/${form.id}/builder`}>Open the form builder</Link> to add questions from the bank.
                </p>
              ) : (
                <div className="survey-table-scroll">
                  <table className="survey-table">
                    <thead>
                      <tr>
                        <th scope="col">#</th>
                        <th scope="col">FORM QUESTION</th>
                        <th scope="col">BANK QUESTION</th>
                        <th scope="col">PROCESSING</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formQuestions.map((q, index) => {
                        const fieldSpec = processingSpec?.fields?.find(
                          (f) =>
                            Number(f.formQuestionId) === Number(q.formQuestionId) ||
                            Number(f.questionId) === Number(q.questionId),
                        )
                        const procSummary = fieldSpec?.process?.length
                          ? fieldSpec.process
                              .map((p) =>
                                p.ai
                                  ? 'AI summary'
                                  : p.compute === 'count_gt'
                                    ? `count > ${p.x ?? 8}`
                                    : String(p.compute || '').replace(/_/g, ' '),
                              )
                              .join(', ')
                          : 'none'
                        return (
                          <tr key={`${q.questionId}-${index}`}>
                            <td className="form-mapping-mono">FQ{index + 1}</td>
                            <td>
                              <div>{q.effectiveText}</div>
                              {q.rewordedText && q.originalText && q.rewordedText !== q.originalText ? (
                                <div className="form-mapping-original">
                                  Bank: “{q.originalText}”
                                </div>
                              ) : null}
                              <div className="form-mapping-tags">
                                <span className="create-form-question-badge">{q.typeLabel}</span>
                                {!q.isRequired ? (
                                  <span className="create-form-question-badge">Optional</span>
                                ) : null}
                              </div>
                            </td>
                            <td className="form-mapping-mono">{q.code}</td>
                            <td className="survey-text-muted">{procSummary}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <aside className="form-mapping-versions">
              <div className="form-preview-toolbar">
                <h2 className="create-form-section-title">Form versions</h2>
                {canEdit && isStructureLocked ? (
                  <button
                    type="button"
                    className="page-action-button page-action-button--secondary"
                    onClick={handleCreateNewVersion}
                    disabled={isCreatingVersion}
                  >
                    {isCreatingVersion ? 'Creating...' : `New v${form.version + 1}`}
                  </button>
                ) : null}
              </div>

              {isVersionsLoading && versions.length === 0 ? (
                <p className="survey-state-text">Loading versions...</p>
              ) : versionsError ? (
                <p className="survey-state-error">{versionsError}</p>
              ) : (
                <div className="form-version-timeline">
                  {versions.map((ver) => {
                    const isCurrent = ver.id === form.id
                    return (
                      <div key={ver.id} className="form-version-item">
                        <div className="form-version-meta">
                          <strong>v{ver.version}</strong> · {formatDate(ver.createdAt)}
                          {isCurrent ? (
                            <span className="form-version-current-tag">Current</span>
                          ) : null}
                        </div>
                        <div className="form-version-desc">
                          {ver.name} ({STATUS_LABELS[ver.status] ?? ver.status} · {ver.assignedLabCount} labs)
                        </div>
                        {!isCurrent ? (
                          <Link
                            to={`/survey-forms/${ver.id}`}
                            className="form-version-open-link"
                          >
                            Open v{ver.version}
                          </Link>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}

              <div className="create-form-info-banner" style={{ marginTop: '14px' }}>
                <strong>Why mapping matters.</strong> Each form question points at a bank question. Reports and wave comparisons match answers by that mapping, so a wording change in v2 still lines up with v1.
              </div>
            </aside>
          </div>
        ) : activeTab === 'labs' ? (
          labs.length === 0 ? (
            <p className="survey-state-text">No labs found for this scope.</p>
          ) : (
            <div className="survey-table-scroll">
              <table className="survey-table">
                <thead>
                  <tr>
                    <th scope="col">LAB</th>
                    <th scope="col" className="survey-col-numeric">
                      LEARNERS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {labs.map((lab) => (
                    <tr key={lab.id}>
                      <td className="survey-cell-strong">{lab.code}</td>
                      <td className="survey-col-numeric">{lab.learnerCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="form-waves-panel">
            {isReleaseOpen ? (
              <div className="form-release-panel">
                <div className="form-preview-toolbar">
                  <h2 className="create-form-section-title">
                    Release wave {waves.length + 1}
                  </h2>
                  <button
                    type="button"
                    className="page-action-button page-action-button--secondary"
                    onClick={() => setIsReleaseOpen(false)}
                  >
                    Close
                  </button>
                </div>

                <div className="form-release-fields">
                  <label className="create-form-field">
                    <span className="create-form-label">Opens</span>
                    <input
                      type="date"
                      className="create-form-control"
                      value={releaseStart}
                      onChange={(e) => setReleaseStart(e.target.value)}
                    />
                  </label>
                  <label className="create-form-field">
                    <span className="create-form-label">Closes</span>
                    <input
                      type="date"
                      className="create-form-control"
                      value={releaseEnd}
                      onChange={(e) => setReleaseEnd(e.target.value)}
                    />
                  </label>
                  <label className="create-form-field">
                    <span className="create-form-label">Form</span>
                    <input
                      type="text"
                      className="create-form-control"
                      value={`v${form.version} (same mapped questions as earlier waves)`}
                      disabled
                    />
                  </label>
                </div>

                <div className="form-release-labs">
                  <div className="form-preview-toolbar">
                    <strong>
                      Labs in this wave ({releaseLabIds.length} of {assignedLabsList.length} assigned)
                    </strong>
                    <div className="form-detail-actions">
                      <button
                        type="button"
                        className="page-action-button page-action-button--secondary"
                        onClick={() =>
                          setReleaseLabIds(assignedLabsList.map((lab) => Number(lab.id)))
                        }
                      >
                        All assigned
                      </button>
                      <button
                        type="button"
                        className="page-action-button page-action-button--secondary"
                        onClick={() => setReleaseLabIds([])}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="lab-assign-grid">
                    {assignedLabsList.map((lab) => {
                      const labId = Number(lab.id)
                      const checked = releaseLabIds.includes(labId)
                      return (
                        <label key={labId} className="lab-assign-check-item">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setReleaseLabIds((prev) =>
                                prev.includes(labId)
                                  ? prev.filter((id) => id !== labId)
                                  : [...prev, labId],
                              )
                            }
                          />
                          <span>{lab.code}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                {(() => {
                  const selectedLabs = assignedLabsList.filter((lab) =>
                    releaseLabIds.includes(Number(lab.id)),
                  )
                  const selectedLearners = selectedLabs.reduce(
                    (sum, lab) => sum + Number(lab.learnerCount ?? 0),
                    0,
                  )
                  const firstLab = selectedLabs[0]
                  const coeSlug = (
                    nameOf(options.coes, form.coeId) || `coe-${form.coeId}`
                  )
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                  const nextWaveNo = waves.length + 1
                  const sampleLink = firstLab
                    ? `${window.location.origin}/f/${coeSlug}/sv-${form.id}-w${nextWaveNo}/${firstLab.code.toLowerCase()}`
                    : ''

                  return (
                    <>
                      {firstLab ? (
                        <div className="form-release-email-preview">
                          <div className="form-release-email-meta">
                            Email preview · one per learner,{' '}
                            {selectedLabs.length > 1
                              ? 'several labs together (multi-cohort)'
                              : 'one lab'}
                          </div>
                          <div>
                            <strong>To:</strong> {selectedLearners} learners across{' '}
                            {selectedLabs.length}{' '}
                            {selectedLabs.length === 1 ? 'lab' : 'labs'}
                          </div>
                          <div>
                            <strong>Subject:</strong> {form.name} · Wave {nextWaveNo} · share your feedback by{' '}
                            {formatDate(releaseEnd)}
                          </div>
                          <p className="form-release-email-body">
                            Please fill in the feedback form for lab {firstLab.code} by{' '}
                            {formatDate(releaseEnd)}. It takes about 2 minutes.
                          </p>
                          <code className="form-release-email-link">{sampleLink}</code>
                        </div>
                      ) : null}

                      <div className="create-form-info-banner">
                        <strong>On release</strong> each lab gets its own link for this wave.
                        The app emails it to {rosterRows.length > 0 ? rosterRows.length : selectedLearners} learners and sends a notice to
                        mentors and the {nameOf(options.coes, form.coeId) || 'CoE'} CoE Head.
                        Responses are stored against each lab.
                      </div>

                      <div className="form-release-labs">
                        <div className="form-preview-toolbar">
                          <div>
                            <strong>Student roster (Master Data / CSV fallback)</strong>
                            <p className="form-question-hint" style={{ margin: '2px 0 0' }}>
                              Optional CSV fallback (`studentId,name,email,labCode`) if Student Master Data API is unavailable.
                            </p>
                          </div>
                          <div className="form-detail-actions">
                            <label className="page-action-button page-action-button--secondary" style={{ cursor: 'pointer' }}>
                              Upload CSV
                              <input
                                type="file"
                                accept=".csv,text/csv"
                                style={{ display: 'none' }}
                                onChange={(event) => {
                                  const file = event.target.files?.[0]
                                  if (!file) return
                                  const reader = new FileReader()
                                  reader.onload = () => {
                                    const parsed = parseStudentRosterCsv(String(reader.result ?? ''))
                                    setRosterRows(parsed.rows)
                                    setRosterErrors(parsed.errors)
                                  }
                                  reader.readAsText(file)
                                  event.target.value = ''
                                }}
                              />
                            </label>
                            {rosterRows.length > 0 ? (
                              <button
                                type="button"
                                className="page-action-button page-action-button--secondary"
                                onClick={() => {
                                  setRosterRows([])
                                  setRosterErrors([])
                                }}
                              >
                                Clear CSV
                              </button>
                            ) : null}
                          </div>
                        </div>
                        {rosterRows.length > 0 ? (
                          <p className="form-question-hint" style={{ color: '#0f766e', marginTop: '6px' }}>
                            Validated {rosterRows.length} student {rosterRows.length === 1 ? 'record' : 'records'} from CSV. Unique tokenized links will be generated per student.
                          </p>
                        ) : null}
                        {rosterErrors.length > 0 ? (
                          <div className="survey-state-error" role="alert" style={{ marginTop: '6px', fontSize: '13px' }}>
                            {rosterErrors.slice(0, 3).map((errMsg) => (
                              <div key={errMsg}>{errMsg}</div>
                            ))}
                            {rosterErrors.length > 3 ? (
                              <div>+{rosterErrors.length - 3} more validation error(s)</div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>

                      {releaseError ? (
                        <p className="survey-state-error" role="alert" style={{ margin: '6px 0' }}>
                          {releaseError}
                        </p>
                      ) : null}

                      <div className="form-detail-actions">
                        <button
                          type="button"
                          className="page-action-button page-action-button--secondary"
                          disabled={selectedLabs.length === 0}
                          onClick={() => {
                            if (!releaseStart || !releaseEnd || releaseEnd <= releaseStart) {
                              setReleaseError('Expiry date must be strictly after launch date.')
                              return
                            }
                            setReleaseError('')
                            createFormWave({
                              formId: form.id,
                              formVersion: form.version,
                              startDate: releaseStart,
                              endDate: releaseEnd,
                              labs: selectedLabs,
                              releaseNow: false,
                              roster: rosterRows,
                              actorName: user?.name || user?.email || 'Admin',
                            })
                            reloadWaves()
                            setIsReleaseOpen(false)
                            setNotice(`Wave ${nextWaveNo} saved as draft.`)
                          }}
                        >
                          Save as draft
                        </button>
                        <button
                          type="button"
                          className="page-action-button page-action-button--secondary"
                          disabled={selectedLabs.length === 0}
                          onClick={() => {
                            if (!releaseStart || !releaseEnd || releaseEnd <= releaseStart) {
                              setReleaseError('Expiry date must be strictly after launch date.')
                              return
                            }
                            setReleaseError('')
                            createFormWave({
                              formId: form.id,
                              formVersion: form.version,
                              startDate: releaseStart,
                              endDate: releaseEnd,
                              labs: selectedLabs,
                              releaseNow: false,
                              scheduleForFuture: true,
                              roster: rosterRows,
                              actorName: user?.name || user?.email || 'Admin',
                            })
                            reloadWaves()
                            setIsReleaseOpen(false)
                            setNotice(`Wave ${nextWaveNo} scheduled for ${formatDate(releaseStart)}.`)
                          }}
                        >
                          Schedule wave
                        </button>
                        <button
                          type="button"
                          className="page-action-button page-action-button--primary"
                          disabled={selectedLabs.length === 0}
                          onClick={() => {
                            if (!releaseStart || !releaseEnd || releaseEnd <= releaseStart) {
                              setReleaseError('Expiry date must be strictly after launch date.')
                              return
                            }
                            setReleaseError('')
                            const created = createFormWave({
                              formId: form.id,
                              formVersion: form.version,
                              startDate: releaseStart,
                              endDate: releaseEnd,
                              labs: selectedLabs,
                              releaseNow: true,
                              roster: rosterRows,
                              actorName: user?.name || user?.email || 'Admin',
                            })
                            reloadWaves()
                            setIsReleaseOpen(false)
                            navigate(`/survey-forms/${form.id}/waves/${created.id}`)
                          }}
                        >
                          Release and email learners
                        </button>
                      </div>
                    </>
                  )
                })()}
              </div>
            ) : null}

            <div className="form-preview-toolbar">
              <div>
                <h2 className="create-form-section-title">Waves</h2>
              </div>
              <button
                type="button"
                className="page-action-button page-action-button--primary"
                disabled={form.status !== 'ACTIVE' || assignedLabsList.length === 0}
                onClick={() => {
                  const dates = defaultWaveDates()
                  setReleaseStart(dates.start)
                  setReleaseEnd(dates.end)
                  setReleaseLabIds(assignedLabsList.map((lab) => Number(lab.id)))
                  setIsReleaseOpen(true)
                }}
              >
                Release wave {waves.length + 1}
              </button>
            </div>

            {form.status === 'DRAFT' ? (
              <div className="create-form-info-banner" role="status">
                <strong>Finish the form first.</strong> Mark the form ready in the{' '}
                <Link to={`/survey-forms/${form.id}/builder`}>form builder</Link>, then a Survey Admin assigns it to labs and you can release wave 1.
              </div>
            ) : assignedLabsList.length === 0 ? (
              <div className="create-form-info-banner" role="status">
                <strong>Waiting for lab assignment.</strong> Assign the form on the{' '}
                <button
                  type="button"
                  className="form-inline-link-btn"
                  onClick={() => {
                    setActiveTab('assignment')
                    setSearchParams({ tab: 'assignment' }, { replace: true })
                  }}
                >
                  Lab assignment
                </button>{' '}
                tab.
              </div>
            ) : null}

            {waves.length === 0 ? (
              <p className="survey-state-text" style={{ textAlign: 'center', padding: '16px 0' }}>
                No waves yet.
              </p>
            ) : (
              <div className="survey-table-scroll">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">WAVE</th>
                      <th scope="col">DATES</th>
                      <th scope="col">LABS</th>
                      <th scope="col">STATUS</th>
                      <th scope="col" className="survey-col-numeric">RESPONSES</th>
                      <th scope="col" />
                    </tr>
                  </thead>
                  <tbody>
                    {waves
                      .slice()
                      .reverse()
                      .map((wave) => {
                        const statusMeta = WAVE_STATUS_LABELS[wave.status] ?? {
                          label: wave.status,
                          tone: 'amber',
                        }
                        const invitedCount = (wave.labs ?? []).reduce(
                          (sum, lab) => sum + Number(lab.learnerCount ?? 0),
                          0,
                        )
                        return (
                          <tr key={wave.id}>
                            <td className="survey-cell-strong">
                              Wave {wave.no}{' '}
                              <span className="survey-form-version">v{wave.formVersion}</span>
                            </td>
                            <td>
                              {formatDate(wave.startDate)} – {formatDate(wave.endDate)}
                            </td>
                            <td>{(wave.labs ?? []).length}</td>
                            <td>
                              <span
                                className={`survey-status-pill survey-status-pill--${statusMeta.tone}`}
                              >
                                <span className="survey-status-dot" aria-hidden="true" />
                                {statusMeta.label}
                              </span>
                            </td>
                            <td className="survey-col-numeric">
                              {wave.responsesCount ?? 0} / {invitedCount}
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <Link
                                to={`/survey-forms/${form.id}/waves/${wave.id}`}
                                className="page-action-button page-action-button--secondary"
                              >
                                Open
                              </Link>
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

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
              {isRenderLoading && !renderPayload ? (
                <p className="survey-state-text">Loading learner preview...</p>
              ) : renderError ? (
                <div className="form-preview-error" role="alert">
                  <p className="survey-state-error">{renderError}</p>
                  <button
                    type="button"
                    className="page-action-button page-action-button--secondary"
                    onClick={loadRenderPayload}
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <LearnerFormRenderer
                  payload={renderPayload}
                  labCode={labs[0]?.code ?? ''}
                  previewMode
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
