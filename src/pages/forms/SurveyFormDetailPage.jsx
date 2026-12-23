import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  fetchLabs,
  fetchSurveyForm,
  fetchSurveyScopeOptions,
  updateSurveyForm,
} from '../../services/surveyFormService'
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

const MISSING_API_TEXT = {
  waves:
    'Waves are not available yet. The backend needs endpoints to create, list and release waves, return the generated survey links, and email the learners.',
  assignment:
    'Lab assignment is not available yet. The backend only returns how many labs are assigned. It needs endpoints to list the assigned labs and to save an assignment.',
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
  }, [formId])

  useEffect(() => {
    loadForm()
  }, [loadForm])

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
    } catch (error) {
      setFieldErrors(error?.fieldErrors ?? {})
      setSaveError(
        error instanceof Error ? error.message : 'Failed to update the form.',
      )
    } finally {
      setIsSaving(false)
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
        </div>
      </header>

      {notice ? (
        <div className="create-form-info-banner" role="status">
          {notice}
        </div>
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
              disabled={isSaving}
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
              disabled={isSaving}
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
          <strong className="form-detail-stat-value">–</strong>
          <span className="form-detail-stat-note">Not available yet</span>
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
        {activeTab === 'labs' ? (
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
          <>
            <MissingApiPanel text={MISSING_API_TEXT[activeTab]} />
            {activeTab === 'assignment' ? (
              <p className="survey-state-text form-detail-assigned-note">
                Currently assigned: {form.assignedLabCount} of {labs.length}{' '}
                {labs.length === 1 ? 'lab' : 'labs'}.
              </p>
            ) : null}
          </>
        )}
      </section>
    </>
  )
}
