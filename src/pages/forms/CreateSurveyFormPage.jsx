import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { usePermissions } from '../../hooks/usePermissions'
import {
  createSurveyForm,
  fetchBankQuestions,
  fetchLabs,
  fetchQuestionBanksForWizard,
  fetchSurveyFormScopes,
  fetchSurveyScopeOptions,
  saveFormQuestions,
} from '../../services/surveyFormService'
import './CreateSurveyFormPage.css'

function formatDefaultFormName(labTypeName, semesterName) {
  const parts = [labTypeName?.trim(), semesterName?.trim()].filter(Boolean)
  return parts.length > 0 ? `${parts.join(' ')} Session Feedback` : ''
}

function findExistingFormForScope(
  groups,
  { coeId, labTypeId, academicYearId, semesterId },
) {
  const group = groups.find((item) => String(item.coeId) === coeId)
  if (!group) return null

  const scope = group.scopes.find(
    (item) =>
      String(item.labTypeId) === labTypeId &&
      String(item.academicYearId) === academicYearId &&
      String(item.semesterId) === semesterId,
  )
  return scope?.form ?? null
}

function pickId(list, wanted) {
  const match = list.find((item) => String(item.id) === String(wanted))
  return String(match?.id ?? list[0]?.id ?? '')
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
  const [labsSummary, setLabsSummary] = useState({
    isLoading: false,
    error: '',
    labsCount: 0,
    learnerCount: 0,
  })
  const [bankQuestions, setBankQuestions] = useState([])
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([])
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false)
  const [questionsError, setQuestionsError] = useState('')
  const [description, setDescription] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [existingGroups, setExistingGroups] = useState([])
  const [banks, setBanks] = useState([])

  const [coeId, setCoeId] = useState('')
  const [labTypeId, setLabTypeId] = useState('')
  const [academicYearId, setAcademicYearId] = useState('')
  const [semesterId, setSemesterId] = useState('')
  const [activeBankId, setActiveBankId] = useState('')
  const [formName, setFormName] = useState('')
  const [hasCustomName, setHasCustomName] = useState(false)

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

        setScopeOptions(options)
        setBanks(loadedBanks)
        setExistingGroups(groups)

        const initialCoe =
          isCoeAdmin && userCoeId
            ? pickId(options.coes, userCoeId)
            : pickId(options.coes, searchParams.get('coe'))
        const initialLabType = pickId(
          options.labTypes,
          searchParams.get('labType'),
        )
        const initialAy = pickId(options.academicYears, searchParams.get('ay'))
        const initialSem = pickId(options.semesters, searchParams.get('sem'))

        setCoeId(initialCoe)
        setLabTypeId(initialLabType)
        setAcademicYearId(initialAy)
        setSemesterId(initialSem)
        setFormName(
          formatDefaultFormName(
            options.labTypes.find((item) => String(item.id) === initialLabType)
              ?.name,
            options.semesters.find((item) => String(item.id) === initialSem)
              ?.name,
          ),
        )

        const initialSemesterNo = options.semesters.find(
          (item) => String(item.id) === initialSem,
        )?.semesterNo
        const defaultBank =
          loadedBanks.find(
            (bank) => Number(bank.semesterId) === Number(initialSemesterNo),
          ) ?? loadedBanks[0]
        setActiveBankId(defaultBank ? String(defaultBank.id) : '')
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
    () =>
      banks.find((bank) => String(bank.id) === activeBankId) ?? banks[0] ?? null,
    [banks, activeBankId],
  )
  const activeBankKey = activeBank?.id ?? null

  const selectedSemester = useMemo(
    () => scopeOptions.semesters.find((item) => String(item.id) === semesterId),
    [scopeOptions.semesters, semesterId],
  )

  const existingForm = useMemo(
    () =>
      findExistingFormForScope(existingGroups, {
        coeId,
        labTypeId,
        academicYearId,
        semesterId,
      }),
    [existingGroups, coeId, labTypeId, academicYearId, semesterId],
  )

  const bankSemesterMismatch = useMemo(() => {
    const bankSemNum = activeBank?.semesterId
    const scopeSemNum = selectedSemester?.semesterNo
    if (!bankSemNum || !scopeSemNum || bankSemNum === scopeSemNum) {
      return ''
    }
    return `This bank is for semester ${bankSemNum}; the scope is semester ${scopeSemNum}.`
  }, [activeBank, selectedSemester])

  // Labs and learners that exist for the chosen scope
  useEffect(() => {
    if (!coeId || !labTypeId || !academicYearId || !semesterId) {
      return undefined
    }

    let cancelled = false
    setLabsSummary((prev) => ({ ...prev, isLoading: true, error: '' }))

    fetchLabs({
      coeId,
      labTypeId,
      academicYearId,
      semesterId,
    })
      .then((labs) => {
        if (cancelled) return
        setLabsSummary({
          isLoading: false,
          error: '',
          labsCount: labs.length,
          learnerCount: labs.reduce((sum, lab) => sum + lab.learnerCount, 0),
        })
      })
      .catch((error) => {
        if (cancelled) return
        setLabsSummary({
          isLoading: false,
          error:
            error instanceof Error ? error.message : 'Unable to load labs.',
          labsCount: 0,
          learnerCount: 0,
        })
      })

    return () => {
      cancelled = true
    }
  }, [coeId, labTypeId, academicYearId, semesterId])

  // Questions of the selected bank
  useEffect(() => {
    if (!activeBankKey) {
      return undefined
    }

    let cancelled = false
    setIsLoadingQuestions(true)
    setQuestionsError('')

    fetchBankQuestions(activeBankKey)
      .then((questions) => {
        if (!cancelled) {
          setBankQuestions(questions)
          setSelectedQuestionIds(questions.map((q) => q.id))
        }
      })
      .catch((error) => {
        if (cancelled) return
        setBankQuestions([])
        setSelectedQuestionIds([])
        setQuestionsError(
          error instanceof Error ? error.message : 'Unable to load questions.',
        )
      })
      .finally(() => {
        if (!cancelled) setIsLoadingQuestions(false)
      })

    return () => {
      cancelled = true
    }
  }, [activeBankKey])

  const toggleQuestion = (questionId) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId],
    )
  }

  const handleScopeFieldChange = (field, value) => {
    if (field === 'coeId' && !canSelectAnyCoe) {
      return
    }
    const nextLabTypeId = field === 'labTypeId' ? value : labTypeId
    const nextSemesterId = field === 'semesterId' ? value : semesterId

    if (field === 'coeId') setCoeId(value)
    if (field === 'labTypeId') setLabTypeId(value)
    if (field === 'academicYearId') setAcademicYearId(value)
    if (field === 'semesterId') setSemesterId(value)
    setFieldErrors({})

    if (!hasCustomName) {
      setFormName(
        formatDefaultFormName(
          scopeOptions.labTypes.find(
            (item) => String(item.id) === nextLabTypeId,
          )?.name,
          scopeOptions.semesters.find(
            (item) => String(item.id) === nextSemesterId,
          )?.name,
        ),
      )
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!coeId || !labTypeId || !academicYearId || !semesterId) {
      setSubmitError('Please select CoE, lab type, academic year, and semester.')
      return
    }
    if (existingForm) {
      setSubmitError(
        `A survey form (${existingForm.name} v${existingForm.version}) already exists for this scope.`,
      )
      return
    }
    if (!labsSummary.isLoading && labsSummary.labsCount === 0) {
      setSubmitError('There are no labs for this scope, so a form cannot be created.')
      return
    }
    if (!formName.trim()) {
      setSubmitError('Please enter a survey form name.')
      return
    }
    if (formName.trim().length > 200) {
      setSubmitError('Form name must not exceed 200 characters.')
      return
    }
    if (bankQuestions.length > 0 && selectedQuestionIds.length === 0) {
      setSubmitError('Please select at least one question from the bank.')
      return
    }

    setSubmitError('')
    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const created = await createSurveyForm({
        name: formName.trim(),
        description: description.trim(),
        coeId: Number(coeId),
        labTypeId: Number(labTypeId),
        academicYearId: Number(academicYearId),
        semesterId: Number(semesterId),
      })

      const selectedQuestions = bankQuestions.filter((q) =>
        selectedQuestionIds.includes(q.id),
      )

      if (selectedQuestions.length > 0) {
        try {
          await saveFormQuestions(
            created.id,
            selectedQuestions.map((q) => ({
              questionId: q.id,
              isRequired: true,
            })),
          )
        } catch (questionsSaveError) {
          navigate(`/survey-forms/${created.id}/builder`, {
            state: {
              notice: `Survey form "${created.name}" was created as ${created.status}, but saving questions failed: ${
                questionsSaveError instanceof Error
                  ? questionsSaveError.message
                  : 'Unable to save selected questions.'
              }`,
            },
          })
          return
        }
      }

      navigate(`/survey-forms/${created.id}/builder`, {
        state: {
          notice:
            selectedQuestions.length > 0
              ? `Form v${created.version} created with ${selectedQuestions.length} ${selectedQuestions.length === 1 ? 'question' : 'questions'}. Review it, then publish when ready.`
              : `Form v${created.version} created. Add questions and publish when ready.`,
        },
      })
    } catch (error) {
      setFieldErrors(error?.fieldErrors ?? {})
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
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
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
                    <option key={coe.id} value={coe.id}>
                      {coe.name}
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
                  value={labTypeId}
                  onChange={(event) =>
                    handleScopeFieldChange('labTypeId', event.target.value)
                  }
                  disabled={isSubmitting}
                >
                  {scopeOptions.labTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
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
                  value={academicYearId}
                  onChange={(event) =>
                    handleScopeFieldChange('academicYearId', event.target.value)
                  }
                  disabled={isSubmitting}
                >
                  {scopeOptions.academicYears.map((ay) => (
                    <option key={ay.id} value={ay.id}>
                      {ay.name}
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
                  value={semesterId}
                  onChange={(event) =>
                    handleScopeFieldChange('semesterId', event.target.value)
                  }
                  disabled={isSubmitting}
                >
                  {scopeOptions.semesters.map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="create-form-helper">
              Lab types, academic years and semesters are common lists for every
              CoE.
            </p>

            {labsSummary.error ? (
              <div className="create-form-duplicate-warning" role="alert">
                {labsSummary.error}
              </div>
            ) : (
              <div className="create-form-info-banner" aria-busy={labsSummary.isLoading}>
                {labsSummary.isLoading ? (
                  'Checking labs for this scope...'
                ) : (
                  <>
                    <strong>
                      {labsSummary.labsCount}{' '}
                      {labsSummary.labsCount === 1 ? 'lab' : 'labs'} and{' '}
                      {labsSummary.learnerCount}{' '}
                      {labsSummary.learnerCount === 1 ? 'learner' : 'learners'}
                    </strong>{' '}
                    exist for this scope in the existing application. After you
                    finish the form, a Super Admin assigns it to the labs that
                    should take it.
                  </>
                )}
              </div>
            )}

            {!labsSummary.isLoading &&
            !labsSummary.error &&
            labsSummary.labsCount === 0 ? (
              <div className="create-form-duplicate-warning" role="status">
                There are no labs for this scope, so a form cannot be created.
                Choose another lab type, academic year or semester.
              </div>
            ) : null}

            {existingForm ? (
              <div className="create-form-duplicate-warning" role="status">
                This scope already has <strong>{existingForm.name}</strong> (v
                {existingForm.version}).{' '}
                <Link to={`/survey-forms/${existingForm.id}`}>Open it</Link> or
                choose another CoE, lab type, academic year, or semester.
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
                  value={activeBank ? String(activeBank.id) : ''}
                  onChange={(event) => setActiveBankId(event.target.value)}
                  disabled={isSubmitting || banks.length === 0}
                >
                  {banks.length === 0 ? (
                    <option value="">No question banks available</option>
                  ) : (
                    banks.map((bank) => (
                      <option key={bank.id} value={bank.id}>
                        {bank.name} ({bank.questionCount}{' '}
                        {bank.questionCount === 1 ? 'question' : 'questions'})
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
                  maxLength={200}
                  onChange={(event) => {
                    setHasCustomName(true)
                    setFormName(event.target.value)
                  }}
                  placeholder="e.g. CodingClub Sem 1 Session Feedback"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.name)}
                  required
                />
                {fieldErrors.name ? (
                  <span className="create-form-submit-error">{fieldErrors.name}</span>
                ) : null}
              </div>
            </div>

            <div className="create-form-field">
              <label className="create-form-label" htmlFor="create-form-description">
                Description shown to learners (optional)
              </label>
              <input
                id="create-form-description"
                type="text"
                className="create-form-control"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="e.g. Your feedback on this week's sessions. It takes about 2 minutes."
                disabled={isSubmitting}
              />
            </div>

            {bankSemesterMismatch ? (
              <p className="create-form-mismatch-hint">
                {bankSemesterMismatch}
              </p>
            ) : null}

            {isLoadingQuestions ? (
              <p className="create-form-empty-questions">Loading questions...</p>
            ) : questionsError ? (
              <p className="create-form-submit-error" role="alert">
                {questionsError}
              </p>
            ) : bankQuestions.length > 0 ? (
              <>
                <p className="create-form-helper">
                  {selectedQuestionIds.length} of {bankQuestions.length}{' '}
                  {bankQuestions.length === 1 ? 'question' : 'questions'} selected
                </p>
                <ul className="create-form-question-list">
                  {bankQuestions.map((question) => (
                    <li key={question.id}>
                      <label className="create-form-question-row">
                        <input
                          type="checkbox"
                          checked={selectedQuestionIds.includes(question.id)}
                          onChange={() => toggleQuestion(question.id)}
                          disabled={isSubmitting}
                        />
                        <span className="create-form-question-text">
                          {question.question}
                        </span>
                        <span className="create-form-question-badge">
                          {question.type}
                        </span>
                        {question.nps ? (
                          <span className="create-form-question-badge create-form-question-badge--nps">
                            NPS
                          </span>
                        ) : null}
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="create-form-empty-questions">
                No questions found in the selected question bank.
              </p>
            )}

            {submitError ? (
              <p className="create-form-submit-error" role="alert">
                {submitError}
              </p>
            ) : existingForm ? (
              <div className="create-form-duplicate-warning" role="status">
                A survey form (<strong>{existingForm.name}</strong> v
                {existingForm.version}) already exists for this scope.{' '}
                <Link to={`/survey-forms/${existingForm.id}`}>Open it</Link> or
                choose another scope above.
              </div>
            ) : !labsSummary.isLoading &&
              !labsSummary.error &&
              labsSummary.labsCount === 0 ? (
              <div className="create-form-duplicate-warning" role="status">
                There are no labs for the selected scope, so a form cannot be
                created. Choose another CoE, lab type, academic year, or semester
                above.
              </div>
            ) : null}

            <div className="create-form-actions">
              <button
                type="submit"
                className="page-action-button page-action-button--primary"
                disabled={
                  isSubmitting ||
                  labsSummary.isLoading ||
                  Boolean(existingForm) ||
                  (!labsSummary.error && labsSummary.labsCount === 0)
                }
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
