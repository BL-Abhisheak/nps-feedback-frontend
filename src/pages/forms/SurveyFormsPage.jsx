import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { usePermissions } from '../../hooks/usePermissions'
import { fetchSurveyFormScopes } from '../../services/surveyFormService'
import './SurveyFormsPage.css'

function formatNpsScore(score) {
  if (score === null || score === undefined) {
    return null
  }
  const numeric = Number(score)
  if (Number.isNaN(numeric)) {
    return null
  }
  return numeric > 0 ? `+${numeric}` : String(numeric)
}

function getNpsClassName(score) {
  if (score === null || score === undefined) {
    return ''
  }
  const numeric = Number(score)
  if (numeric < 0) return 'survey-nps--negative'
  if (numeric <= 30) return 'survey-nps--moderate'
  return 'survey-nps--positive'
}

const FORM_STATUS_LABELS = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  RETIRED: 'Retired',
}

function getFormStatusInfo(form) {
  if (!form) return null

  const count = Number(form.assignedLabCount ?? 0)
  const statusLabel = FORM_STATUS_LABELS[form.status] ?? form.status
  const labsLabel =
    count > 0
      ? `${count} ${count === 1 ? 'lab' : 'labs'} assigned`
      : 'no labs assigned'

  return {
    tone: form.status === 'ACTIVE' || count > 0 ? 'green' : 'amber',
    label: `${statusLabel} · ${labsLabel}`,
  }
}

/**
 * Displays survey forms grouped by CoE and scope.
 */
export function SurveyFormsPage() {
  const navigate = useNavigate()
  const { isCoeAdmin, userCoeId } = usePermissions()
  const [groups, setGroups] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadScopes = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')

    try {
      const result = await fetchSurveyFormScopes()
      setGroups(result.groups)
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load survey forms right now.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadScopes()
  }, [loadScopes])

  const openCreateForScope = (scope) => {
    const query = new URLSearchParams({
      coe: isCoeAdmin && userCoeId ? userCoeId : scope.coeId,
      labType: scope.labTypeId,
      ay: scope.academicYearId,
      sem: scope.semesterId,
    })
    navigate(`/survey-forms/create?${query.toString()}`)
  }

  const visibleGroups =
    isCoeAdmin && userCoeId
      ? groups.filter((group) => String(group.coeId) === userCoeId)
      : groups

  return (
    <>
      <PageHeader
        title="Survey forms"
        subtitle="Under each CoE, every lab type, academic year and semester gets one dynamic form built from the question bank. A Super Admin assigns the form to labs, and every wave reuses it."
        actions={
          <Link
            to="/survey-forms/create"
            className="page-action-button page-action-button--primary"
          >
            Create survey form
          </Link>
        }
      />

      {isCoeAdmin ? (
        <div
          role="note"
          style={{
            marginBottom: '16px',
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            color: '#1e3a8a',
            fontSize: '13px',
          }}
        >
          CoE Admin view: scoped to your CoE
          {userCoeId ? ` (#${userCoeId})` : ''}. You can view forms, but only a
          Super Admin can assign forms to labs.
        </div>
      ) : null}

      {isLoading ? (
        <section className="survey-state-card" aria-busy="true">
          <p className="survey-state-text">Loading survey forms by CoE...</p>
        </section>
      ) : loadError ? (
        <section className="survey-state-card" role="alert">
          <p className="survey-state-error">{loadError}</p>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={loadScopes}
          >
            Retry
          </button>
        </section>
      ) : visibleGroups.length === 0 ? (
        <section className="survey-state-card">
          <p className="survey-state-text">
            No survey forms created yet. Click <strong>Create survey form</strong>{' '}
            to add your first CoE section and survey form.
          </p>
          <Link
            to="/survey-forms/create"
            className="page-action-button page-action-button--primary"
          >
            Create survey form
          </Link>
        </section>
      ) : (
        <div className="survey-coe-list">
          {visibleGroups.map((group) => (
            <section
              key={group.coeId}
              className="survey-coe-card"
              aria-labelledby={`coe-heading-${group.coeId}`}
            >
              <header className="survey-coe-header">
                <h2
                  id={`coe-heading-${group.coeId}`}
                  className="survey-coe-name"
                >
                  {group.coeName}
                </h2>
                {group.totalLabs > 0 ? (
                  <span className="survey-coe-labs-count">
                    {group.totalLabs} {group.totalLabs === 1 ? 'lab' : 'labs'}
                  </span>
                ) : null}
              </header>

              <div className="survey-table-scroll">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">LAB TYPE</th>
                      <th scope="col">AY</th>
                      <th scope="col">SEM</th>
                      <th scope="col" className="survey-col-numeric">
                        LABS
                      </th>
                      <th scope="col">SURVEY FORM</th>
                      <th scope="col">STATUS</th>
                      <th scope="col">WAVES</th>
                      <th scope="col" className="survey-col-numeric">
                        LATEST NPS
                      </th>
                      <th scope="col" className="survey-col-action">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.scopes.map((scope) => {
                      const statusInfo = getFormStatusInfo(scope.form)
                      const formattedNps = formatNpsScore(scope.latestNps)

                      return (
                        <tr key={scope.scopeId}>
                          <td className="survey-cell-strong">
                            {scope.labType}
                          </td>
                          <td>{scope.academicYear}</td>
                          <td>{scope.semester}</td>
                          <td className="survey-col-numeric">
                            {scope.labsCount > 0 ? (
                              scope.labsCount
                            ) : (
                              <span className="survey-dash">–</span>
                            )}
                          </td>
                          <td>
                            {scope.form ? (
                              <span className="survey-form-name">
                                <Link
                                  to={`/survey-forms/${scope.form.id}`}
                                  className="survey-form-link"
                                >
                                  <strong>{scope.form.name}</strong>
                                </Link>{' '}
                                <span className="survey-form-version">
                                  v{scope.form.version}
                                </span>
                              </span>
                            ) : (
                              <span className="survey-none-yet">None yet</span>
                            )}
                          </td>
                          <td>
                            {statusInfo ? (
                              <span
                                className={`survey-status-pill survey-status-pill--${statusInfo.tone}`}
                              >
                                <span
                                  className="survey-status-dot"
                                  aria-hidden="true"
                                />
                                {statusInfo.label}
                              </span>
                            ) : null}
                          </td>
                          <td>
                            {scope.waves.length > 0 ? (
                              <div className="survey-waves-list">
                                {scope.waves.map((wave) => (
                                  <span
                                    key={wave.code}
                                    className={`survey-wave-chip survey-wave-chip--${wave.status || 'closed'}`}
                                  >
                                    {wave.code}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="survey-dash">–</span>
                            )}
                          </td>
                          <td
                            className={`survey-col-numeric ${getNpsClassName(scope.latestNps)}`}
                          >
                            {formattedNps !== null ? (
                              <span className="survey-nps-value">
                                {formattedNps}
                              </span>
                            ) : (
                              <span className="survey-dash">–</span>
                            )}
                          </td>
                          <td className="survey-col-action">
                            {!scope.form ? (
                              <button
                                type="button"
                                className="survey-create-row-button"
                                onClick={() =>
                                  openCreateForScope({
                                    coeId: group.coeId,
                                    labTypeId: scope.labTypeId,
                                    academicYearId: scope.academicYearId,
                                    semesterId: scope.semesterId,
                                  })
                                }
                              >
                                Create form
                              </button>
                            ) : (
                              <Link
                                to={`/survey-forms/${scope.form.id}`}
                                className="survey-create-row-button"
                              >
                                Open
                              </Link>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

