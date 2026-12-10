import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { usePermissions } from '../../hooks/usePermissions'
import {
  createSurveyForm,
  fetchQuestionBanksForWizard,
  fetchSurveyFormScopes,
  fetchSurveyScopeOptions,
} from '../../services/surveyFormService'
import './CreateSurveyFormPage.css'

function formatDefaultFormName(labType, semester) {
  const parts = [labType?.trim(), semester?.trim()].filter(Boolean)
  return parts.length > 0 ? `${parts.join(' ')} Session Feedback` : ''
}

function getSemesterNumber(semesterLabel) {
  const match = String(semesterLabel || '').match(/\d+/)
  return match ? match[0] : ''
}

function findExistingFormForScope(
  groups,
  { coeId, labType, academicYear, semester },
) {
  const group = groups.find((item) => item.coeId === coeId)
  if (!group) return null

  const scope = group.scopes.find(
    (item) =>
      item.labType.toLowerCase() === labType.toLowerCase() &&
      item.academicYear.toLowerCase() === academicYear.toLowerCase() &&
      item.semester.toLowerCase() === semester.toLowerCase(),
  )
  return scope?.form ?? null
}

/**
 * Dedicated page for creating a new survey form from scope master data and a question bank.
 */
export function CreateSurveyFormPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { isCoeAdmin, userCoeId, canSelectAnyCoe } = usePermissions()

  const [scopeOptions, setScopeOptions] = useState({
    coes: [],
    labTypes: [],
    academicYears: [],
    semesters: [],
  })
  const [existingGroups, setExistingGroups] = useState([])
  const [banks, setBanks] = useState([])

  const [coeId, setCoeId] = useState('')
  const [labType, setLabType] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [semester, setSemester] = useState('')
  const [activeBankId, setActiveBankId] = useState('')
  const [formName, setFormName] = useState('')
  const [hasCustomName, setHasCustomName] = useState(false)
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([])

  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setLoadError('')

    Promise.all([
      fetchSurveyScopeOptions(),
      fetchQuestionBanksForWizard(),
      fetchSurveyFormScopes(),
    ])
      .then(([options, { banks: loadedBanks }, { groups }]) => {
        if (cancelled) return

        const normalizedCoes =
          isCoeAdmin &&
          userCoeId &&
          !options.coes.some((item) => String(item.coeId) === userCoeId)
            ? [{ coeId: userCoeId, coeName: `CoE #${userCoeId}` }, ...options.coes]
            : options.coes

        setScopeOptions({ ...options, coes: normalizedCoes })
        setBanks(loadedBanks)
        setExistingGroups(groups)

        const queryCoe = searchParams.get('coe')
        const queryLabType = searchParams.get('labType')
        const queryAy = searchParams.get('ay')
        const querySem = searchParams.get('sem')

        const lockedCoe =
          isCoeAdmin && userCoeId
            ? normalizedCoes.find((item) => String(item.coeId) === userCoeId)?.coeId ??
              userCoeId
            : null

        const initialCoe =
          lockedCoe ??
          normalizedCoes.find((item) => item.coeId === queryCoe)?.coeId ??
          normalizedCoes[0]?.coeId ??
          ''
        const initialLabType =
          options.labTypes.find((item) => item === queryLabType) ??
          options.labTypes[0] ??
          ''
        const initialAy =
          options.academicYears.find((item) => item === queryAy) ??
          options.academicYears.find((item) => item === '2025-29') ??
          options.academicYears[0] ??
          ''
        const initialSem =
          options.semesters.find((item) => item === querySem) ??
          options.semesters[0] ??
          ''

        setCoeId(initialCoe)
        setLabType(initialLabType)
        setAcademicYear(initialAy)
        setSemester(initialSem)
        setFormName(formatDefaultFormName(initialLabType, initialSem))

        if (loadedBanks.length > 0) {
          const defaultBank = loadedBanks[0]
          setActiveBankId(defaultBank.id)
          setSelectedQuestionIds(defaultBank.questions.map((q) => q.id))
        }
      })
      .catch((error) => {
        if (cancelled) return
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load form creation data.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [searchParams, isCoeAdmin, userCoeId])

  const activeBank = useMemo(
    () => banks.find((bank) => bank.id === activeBankId) ?? banks[0] ?? null,
    [banks, activeBankId],
  )

  const existingForm = useMemo(
    () =>
      findExistingFormForScope(existingGroups, {
        coeId,
        labType,
        academicYear,
        semester,
      }),
    [existingGroups, coeId, labType, academicYear, semester],
  )

  const bankSemesterMismatch = useMemo(() => {
    const bankSemNum = getSemesterNumber(activeBank?.semester)
    const scopeSemNum = getSemesterNumber(semester)
    if (!bankSemNum || !scopeSemNum || bankSemNum === scopeSemNum) {
      return ''
    }
    return `This bank is for semester ${bankSemNum}; the scope is semester ${scopeSemNum}.`
  }, [activeBank, semester])

  const handleScopeFieldChange = (field, value) => {
    if (field === 'coeId' && !canSelectAnyCoe) {
      return
    }
    const nextLabType = field === 'labType' ? value : labType
    const nextSemester = field === 'semester' ? value : semester

    if (field === 'coeId') setCoeId(value)
    if (field === 'labType') setLabType(value)
    if (field === 'academicYear') setAcademicYear(value)
    if (field === 'semester') setSemester(value)

    if (!hasCustomName) {
      setFormName(formatDefaultFormName(nextLabType, nextSemester))
    }
  }

  const handleBankChange = (nextBankId) => {
    setActiveBankId(nextBankId)
    const nextBank = banks.find((item) => item.id === nextBankId)
    if (nextBank) {
      setSelectedQuestionIds(nextBank.questions.map((q) => q.id))
    } else {
      setSelectedQuestionIds([])
    }
  }

  const toggleQuestion = (questionId) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId],
    )
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!coeId || !labType || !academicYear || !semester) {
      setSubmitError('Please select CoE, lab type, academic year, and semester.')
      return
    }
    if (existingForm) {
      setSubmitError(
        `A survey form (${existingForm.name} v${existingForm.version}) already exists for this scope.`,
      )
      return
    }
    if (!formName.trim()) {
      setSubmitError('Please enter a survey form name.')
      return
    }
    if (banks.length > 0 && selectedQuestionIds.length === 0) {
      setSubmitError('Please select at least one question from the bank.')
      return
    }

    const coeEntry = scopeOptions.coes.find((item) => item.coeId === coeId)
    setSubmitError('')
    setIsSubmitting(true)

    try {
      await createSurveyForm({
        coeId,
        coeName: coeEntry?.coeName ?? coeId,
        labType,
        academicYear,
        semester,
        name: formName.trim(),
        bankId: activeBank?.id ?? '',
        questionIds: selectedQuestionIds,
      })
      navigate('/survey-forms')
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Failed to create survey form.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <nav className="create-form-breadcrumb" aria-label="Breadcrumb">
        <Link to="/survey-forms" className="create-form-breadcrumb-link">
          Survey forms
        </Link>
        <span aria-hidden="true">/</span>
        <span>Create</span>
      </nav>

      <PageHeader
        title="Create survey form"
        subtitle={
          <>
            Choose the CoE, lab type, academic year and semester, then pick
            questions from the bank.
            <br />
            The form is built once and reused for every wave.
          </>
        }
      />

      {isLoading ? (
        <section className="survey-state-card" aria-busy="true">
          <p className="survey-state-text">Loading scope and question bank options...</p>
        </section>
      ) : loadError ? (
        <section className="survey-state-card" role="alert">
          <p className="survey-state-error">{loadError}</p>
        </section>
      ) : (
        <form className="create-form-stack" onSubmit={handleSubmit} noValidate>
          <section className="create-form-card" aria-labelledby="scope-section-title">
            <h2 id="scope-section-title" className="create-form-section-title">
              1. Scope
            </h2>

            <div className="create-form-scope-grid">
              <div className="create-form-field">
                <label className="create-form-label" htmlFor="create-coe">
                  CoE
                </label>
                <select
                  id="create-coe"
                  className="create-form-control"
                  value={coeId}
                  onChange={(event) =>
                    handleScopeFieldChange('coeId', event.target.value)
                  }
                  disabled={isSubmitting || !canSelectAnyCoe}
                  title={
                    !canSelectAnyCoe
                      ? 'CoE is locked to your assigned CoE'
                      : undefined
                  }
                >
                  {scopeOptions.coes.map((coe) => (
                    <option key={coe.coeId} value={coe.coeId}>
                      {coe.coeName}
                    </option>
                  ))}
                </select>
                {!canSelectAnyCoe ? (
                  <span style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                    Locked to your assigned CoE
                  </span>
                ) : null}
              </div>

              <div className="create-form-field">
                <label className="create-form-label" htmlFor="create-lab-type">
                  Lab type
                </label>
                <select
                  id="create-lab-type"
                  className="create-form-control"
                  value={labType}
                  onChange={(event) =>
                    handleScopeFieldChange('labType', event.target.value)
                  }
                  disabled={isSubmitting}
                >
                  {scopeOptions.labTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>

              <div className="create-form-field">
                <label className="create-form-label" htmlFor="create-ay">
                  Academic year
                </label>
                <select
                  id="create-ay"
                  className="create-form-control"
                  value={academicYear}
                  onChange={(event) =>
                    handleScopeFieldChange('academicYear', event.target.value)
                  }
                  disabled={isSubmitting}
                >
                  {scopeOptions.academicYears.map((ay) => (
                    <option key={ay} value={ay}>
                      {ay}
                    </option>
                  ))}
                </select>
              </div>

              <div className="create-form-field">
                <label className="create-form-label" htmlFor="create-semester">
                  Semester
                </label>
                <select
                  id="create-semester"
                  className="create-form-control"
                  value={semester}
                  onChange={(event) =>
                    handleScopeFieldChange('semester', event.target.value)
                  }
                  disabled={isSubmitting}
                >
                  {scopeOptions.semesters.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="create-form-helper">
              Master data loaded from common lists for every CoE.
            </p>

            <div className="create-form-info-banner">
              Labs in this scope live in the existing application. After you
              finish the form, a Super Admin assigns it to the labs that should
              take it.
            </div>

            {existingForm ? (
              <div className="create-form-duplicate-warning" role="status">
                This scope already has <strong>{existingForm.name}</strong> (v
                {existingForm.version}). Choose another CoE, lab type, academic
                year, or semester.
              </div>
            ) : null}
          </section>

          <section
            className="create-form-card"
            aria-labelledby="questions-section-title"
          >
            <h2
              id="questions-section-title"
              className="create-form-section-title"
            >
              2. Questions & form name
            </h2>

            <div className="create-form-bank-row">
              <div className="create-form-field">
                <label className="create-form-label" htmlFor="create-bank">
                  Question bank
                </label>
                <select
                  id="create-bank"
                  className="create-form-control"
                  value={activeBank?.id ?? ''}
                  onChange={(event) => handleBankChange(event.target.value)}
                  disabled={isSubmitting || banks.length === 0}
                >
                  {banks.length === 0 ? (
                    <option value="">No question banks available</option>
                  ) : (
                    banks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.name} ({bank.questions.length} questions)
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="create-form-field">
                <label className="create-form-label" htmlFor="create-form-name">
                  Form name
                </label>
                <input
                  id="create-form-name"
                  type="text"
                  className="create-form-control"
                  value={formName}
                  onChange={(event) => {
                    setHasCustomName(true)
                    setFormName(event.target.value)
                  }}
                  placeholder="e.g. CodingClub Sem 1 Session Feedback"
                  disabled={isSubmitting}
                  required
                />
              </div>
            </div>

            {bankSemesterMismatch ? (
              <p className="create-form-mismatch-hint">
                {bankSemesterMismatch}
              </p>
            ) : null}

            {activeBank?.questions?.length ? (
              <ul className="create-form-question-list">
                {activeBank.questions.map((question) => {
                  const checked = selectedQuestionIds.includes(question.id)
                  const typeLabel =
                    question.typeLabel ?? question.type ?? 'Question'
                  return (
                    <li key={question.id}>
                      <label className="create-form-question-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuestion(question.id)}
                          disabled={isSubmitting}
                        />
                        <span className="create-form-question-text">
                          {question.text}
                        </span>
                        <span className="create-form-question-badge">
                          {typeLabel}
                        </span>
                        {question.isNps ? (
                          <span className="create-form-question-badge create-form-question-badge--nps">
                            NPS
                          </span>
                        ) : null}
                      </label>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="create-form-empty-questions">
                No questions found in the selected question bank.
              </p>
            )}

            {submitError ? (
              <p className="create-form-submit-error" role="alert">
                {submitError}
              </p>
            ) : null}

            <div className="create-form-actions">
              <button
                type="submit"
                className="page-action-button page-action-button--primary"
                disabled={isSubmitting || Boolean(existingForm)}
              >
                {isSubmitting ? 'Creating...' : 'Create form'}
              </button>
            </div>
          </section>
        </form>
      )}
    </>
  )
}
