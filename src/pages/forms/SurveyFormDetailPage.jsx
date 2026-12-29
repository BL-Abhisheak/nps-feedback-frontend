import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  createNewSurveyFormVersion,
  fetchFormAssignments,
  fetchLabs,
  fetchProcessingSpec,
  fetchSurveyForm,
  fetchSurveyFormRenderPayload,
  fetchSurveyFormVersions,
  fetchSurveyScopeOptions,
  publishSurveyForm,
  retireSurveyForm,
  updateSurveyForm,
} from '../../services/surveyFormService'
import { LearnerFormRenderer } from '../../components/forms/LearnerFormRenderer'
import { ProcessingSpecTab } from '../../components/forms/ProcessingSpecTab'
import LabAssignmentTab from '../../components/forms/LabAssignmentTab'
import './CreateSurveyFormPage.css'
import './SurveyFormsPage.css'
import './SurveyFormDetailPage.css'

const TABS = [
  { id: 'waves', label: 'Waves' },
  { id: 'assignment', label: 'Lab assignment' },
  { id: 'mapping', label: 'Form and mapping' },
  { id: 'preview', label: 'Preview' },
  { id: 'processing', label: 'Processing' },
  { id: 'versions', label: 'Versions' },
  { id: 'labs', label: 'Labs' },
]

const STATUS_LABELS = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  RETIRED: 'Retired',
}

const MISSING_API_TEXT = {
  waves:
    'Waves are not available yet. The backend needs endpoints to create, list and release waves, return the generated survey links, and email the learners.',
  mapping:
    'Question mapping is not available yet. The backend needs endpoints to add, remove and reorder the questions of a form, and to move a form from draft to ready.',
}

function nameOf(list, id) {
  return list.find((item) => item.id === id)?.name ?? ''
}

function MissingApiPanel({ text }) {
  return (
    <div className="form-detail-missing" role="note">
      <strong>Backend support needed.</strong> {text}
    </div>
  )
}

/**
 * Shows one survey form with the details the backend returns today.
 */
export function SurveyFormDetailPage() {
  const { formId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const [form, setForm] = useState(null)
  const [options, setOptions] = useState(null)
  const [labs, setLabs] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState('waves')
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
  }, [formId, loadAssignments, loadProcessingSpec, loadRenderPayload, loadVersions])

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

  const statusLabel = STATUS_LABELS[form.status] ?? form.status
  const canEdit = form.status !== 'RETIRED'
  const isStructureLocked = form.status === 'ACTIVE' || form.status === 'RETIRED'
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
            className={`survey-status-pill survey-status-pill--${
              form.status === 'ACTIVE' || form.assignedLabCount > 0
                ? 'green'
                : 'amber'
            }`}
          >
            <span className="survey-status-dot" aria-hidden="true" />
            {statusLabel}
          </span>
          <span className="survey-form-version">Form v{form.version}</span>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={() => setIsLearnerPreviewOpen(true)}
          >
            Preview as learner
          </button>
          {!isEditing ? (
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={startEditing}
              disabled={!canEdit}
              title={canEdit ? undefined : 'A retired form cannot be edited'}
            >
              Edit form
            </button>
          ) : null}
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
            {form.assignedLabCount}
            <span className="form-detail-stat-total"> / {labs.length}</span>
          </strong>
          <span className="form-detail-stat-note">
            {learnerCount} learners in this scope
          </span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Waves released</span>
          <strong className="form-detail-stat-value">–</strong>
          <span className="form-detail-stat-note">Not available yet</span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Questions</span>
          <strong className="form-detail-stat-value">
            {renderPayload ? (renderPayload.questions?.length ?? 0) : '–'}
          </strong>
          <span className="form-detail-stat-note">
            {renderPayload ? 'Ready in render payload' : 'Not available yet'}
          </span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Responses stored</span>
          <strong className="form-detail-stat-value">–</strong>
          <span className="form-detail-stat-note">Not available yet</span>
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
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="create-form-card" role="tabpanel">
        {activeTab === 'preview' ? (
          <div className="form-preview-panel">
            <div className="form-preview-toolbar">
              <div>
                <h2 className="create-form-section-title">Live preview</h2>
                <p className="form-preview-subtitle">
                  Renders the learner form from the render payload with submit disabled.
                </p>
              </div>
              <div className="form-detail-actions">
                <button
                  type="button"
                  className="page-action-button page-action-button--secondary"
                  onClick={loadRenderPayload}
                  disabled={isRenderLoading}
                >
                  {isRenderLoading ? 'Refreshing...' : 'Refresh preview'}
                </button>
                <button
                  type="button"
                  className="page-action-button page-action-button--primary"
                  onClick={() => setIsLearnerPreviewOpen(true)}
                  disabled={isRenderLoading || !renderPayload}
                >
                  Preview as learner
                </button>
              </div>
            </div>

            {isRenderLoading && !renderPayload ? (
              <p className="survey-state-text">Loading live preview...</p>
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
              <div className="form-preview-canvas">
                <LearnerFormRenderer payload={renderPayload} previewMode />
              </div>
            )}
          </div>
        ) : activeTab === 'processing' ? (
          <ProcessingSpecTab
            formId={form.id}
            formStatus={form.status}
            questions={renderPayload?.questions ?? []}
            spec={processingSpec}
            isLoading={isProcessingLoading || isRenderLoading}
            error={processingError || renderError}
            onReload={() => {
              loadRenderPayload()
              loadProcessingSpec()
            }}
            onSpecSaved={setProcessingSpec}
          />
        ) : activeTab === 'versions' ? (
          <div className="form-versions-panel">
            <div className="form-preview-toolbar">
              <div>
                <h2 className="create-form-section-title">Version history</h2>
                <p className="form-preview-subtitle">
                  All versions created for this CoE, lab type, academic year, and semester.
                </p>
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
            </div>

            {isVersionsLoading && versions.length === 0 ? (
              <p className="survey-state-text">Loading version history...</p>
            ) : versionsError ? (
              <div className="form-preview-error" role="alert">
                <p className="survey-state-error">{versionsError}</p>
                <button
                  type="button"
                  className="page-action-button page-action-button--secondary"
                  onClick={loadVersions}
                >
                  Retry
                </button>
              </div>
            ) : versions.length === 0 ? (
              <p className="survey-state-text">No versions found for this scope.</p>
            ) : (
              <div className="survey-table-scroll">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">VERSION</th>
                      <th scope="col">NAME</th>
                      <th scope="col">STATUS</th>
                      <th scope="col" className="survey-col-numeric">
                        ASSIGNED LABS
                      </th>
                      <th scope="col">CREATED</th>
                      <th scope="col" className="survey-col-action">
                        ACTION
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {versions.map((ver) => {
                      const isCurrent = ver.id === form.id
                      const verStatus = STATUS_LABELS[ver.status] ?? ver.status
                      return (
                        <tr key={ver.id}>
                          <td className="survey-cell-strong">
                            v{ver.version}
                            {isCurrent ? (
                              <span className="form-version-current-tag">Current</span>
                            ) : null}
                          </td>
                          <td>{ver.name}</td>
                          <td>
                            <span
                              className={`survey-status-pill survey-status-pill--${
                                ver.status === 'ACTIVE' ? 'green' : 'amber'
                              }`}
                            >
                              <span className="survey-status-dot" aria-hidden="true" />
                              {verStatus}
                            </span>
                          </td>
                          <td className="survey-col-numeric">{ver.assignedLabCount}</td>
                          <td>{formatDate(ver.createdAt)}</td>
                          <td className="survey-col-action">
                            {isCurrent ? (
                              <span className="survey-text-muted">Viewing</span>
                            ) : (
                              <Link
                                to={`/survey-forms/${ver.id}`}
                                className="page-action-button page-action-button--secondary"
                              >
                                Open v{ver.version}
                              </Link>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : activeTab === 'assignment' ? (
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
          <MissingApiPanel text={MISSING_API_TEXT[activeTab]} />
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
