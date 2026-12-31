import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { usePermissions } from '../../hooks/usePermissions'
import { fetchSurveyFormScopes } from '../../services/surveyFormService'
import { listFormWaves } from '../../services/waveService'
import './SurveyFormsPage.css'

function getWaveChipTone(status) {
  const upper = String(status || '').toUpperCase()
  if (upper === 'ACTIVE' || upper === 'OPEN') return 'active'
  if (upper === 'ON_HOLD' || upper === 'DRAFT') return 'held'
  return 'closed'
}

function getScopeLatestNps(waves) {
  if (!Array.isArray(waves) || waves.length === 0) return null
  for (let i = waves.length - 1; i >= 0; i -= 1) {
    const wave = waves[i]
    if (wave?.nps !== null && wave?.nps !== undefined && !Number.isNaN(Number(wave.nps))) {
      return Number(wave.nps)
    }
    const responses = Array.isArray(wave?.responses) ? wave.responses : []
    const scores = responses
      .map((item) => Number(item?.npsScore))
      .filter((score) => !Number.isNaN(score))
    if (scores.length > 0) {
      const promoters = scores.filter((s) => s >= 9).length
      const detractors = scores.filter((s) => s <= 6).length
      return Math.round(((promoters - detractors) / scores.length) * 100)
    }
  }
  return null
}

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

function getFormStatusInfo(form) {
  if (!form) return null

  const count = Number(form.assignedLabCount ?? 0)
  if (form.status === 'RETIRED') {
    return {
      tone: 'amber',
      label: 'Retired',
    }
  }
  if (count > 0) {
    return {
      tone: 'green',
      label: `Assigned to ${count} ${count === 1 ? 'lab' : 'labs'}`,
    }
  }
  if (form.status === 'ACTIVE') {
    return {
      tone: 'amber',
      label: 'Awaiting lab assignment',
    }
  }

  return {
    tone: 'amber',
    label: 'Draft form',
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
          Survey Admin can assign forms to labs.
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
                      const scopeWaves = scope.form?.id
                        ? listFormWaves(scope.form.id)
                        : scope.waves || []
                      const computedNps =
                        getScopeLatestNps(scopeWaves) ?? scope.latestNps
                      const formattedNps = formatNpsScore(computedNps)

                      return (
                        <tr
                          key={scope.scopeId}
                          className={scope.form ? 'survey-row--clickable' : undefined}
                          onClick={
                            scope.form
                              ? () => navigate(`/survey-forms/${scope.form.id}`)
                              : undefined
                          }
                        >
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
                                  onClick={(event) => event.stopPropagation()}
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
                            {scopeWaves.length > 0 ? (
                              <div className="survey-waves-list">
                                {scopeWaves.map((wave, idx) => {
                                  const waveCode =
                                    wave.code || `W${wave.waveNumber || idx + 1}`
                                  return wave.id && scope.form?.id ? (
                                    <Link
                                      key={wave.id || waveCode}
                                      to={`/survey-forms/${scope.form.id}/waves/${wave.id}`}
                                      className={`survey-wave-chip survey-wave-chip--${getWaveChipTone(wave.status)}`}
                                      onClick={(event) => event.stopPropagation()}
                                      title={`${wave.label || waveCode} (${wave.status})`}
                                    >
                                      {waveCode}
                                    </Link>
                                  ) : (
                                    <span
                                      key={waveCode}
                                      className={`survey-wave-chip survey-wave-chip--${getWaveChipTone(wave.status)}`}
                                    >
                                      {waveCode}
                                    </span>
                                  )
                                })}
                              </div>
                            ) : (
                              <span className="survey-dash">–</span>
                            )}
                          </td>
                          <td
                            className={`survey-col-numeric ${getNpsClassName(computedNps)}`}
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
                                onClick={(event) => {
                                  event.stopPropagation()
                                  openCreateForScope({
                                    coeId: group.coeId,
                                    labTypeId: scope.labTypeId,
                                    academicYearId: scope.academicYearId,
                                    semesterId: scope.semesterId,
                                  })
                                }}
                              >
                                Create form
                              </button>
                            ) : null}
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

