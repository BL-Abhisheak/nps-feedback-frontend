import { useEffect, useMemo, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { usePermissions } from '../../hooks/usePermissions'
import {
  fetchLabs,
  fetchSurveyFormScopes,
  fetchSurveyScopeOptions,
} from '../../services/surveyFormService'
import './MasterDataPage.css'

/**
 * Read-only Master data view aligned with Prototype #master.
 * Reads live CoEs, Lab types, Academic years, Semesters, and Labs from backend APIs.
 */
export function MasterDataPage() {
  const { isCoeAdmin, userCoeId } = usePermissions()
  const [options, setOptions] = useState({
    coes: [],
    labTypes: [],
    academicYears: [],
    semesters: [],
  })
  const [groups, setGroups] = useState([])
  const [allLabs, setAllLabs] = useState([])
  const [selectedScopeId, setSelectedScopeId] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    setIsLoading(true)
    setErrorMessage('')

    Promise.all([
      fetchSurveyScopeOptions(),
      fetchSurveyFormScopes(),
      fetchLabs(),
    ])
      .then(([loadedOptions, loadedScopes, loadedLabs]) => {
        if (!isMounted) return
        setOptions(loadedOptions)
        setGroups(Array.isArray(loadedScopes?.groups) ? loadedScopes.groups : [])
        setAllLabs(Array.isArray(loadedLabs) ? loadedLabs : [])
      })
      .catch((err) => {
        if (!isMounted) return
        setErrorMessage(err?.message || 'Unable to load master data.')
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const visibleGroups = useMemo(() => {
    if (isCoeAdmin && userCoeId) {
      return groups.filter((g) => String(g.coeId) === String(userCoeId))
    }
    return groups
  }, [groups, isCoeAdmin, userCoeId])

  const visibleCoes = useMemo(() => {
    if (isCoeAdmin && userCoeId) {
      return options.coes.filter((c) => String(c.id) === String(userCoeId))
    }
    return options.coes
  }, [options.coes, isCoeAdmin, userCoeId])

  const visibleScopes = useMemo(
    () => visibleGroups.flatMap((g) => g.scopes || []),
    [visibleGroups],
  )

  const activeScope = useMemo(() => {
    if (visibleScopes.length === 0) return null
    return (
      visibleScopes.find((s) => s.scopeId === selectedScopeId) || visibleScopes[0]
    )
  }, [visibleScopes, selectedScopeId])

  const scopeLabs = useMemo(() => {
    if (!activeScope) return []
    return allLabs.filter(
      (lab) =>
        Number(lab.coeId) === Number(activeScope.coeId) &&
        Number(lab.labTypeId) === Number(activeScope.labTypeId) &&
        Number(lab.academicYearId) === Number(activeScope.academicYearId) &&
        Number(lab.semesterId) === Number(activeScope.semesterId),
    )
  }, [allLabs, activeScope])

  return (
    <>
      <PageHeader
        title="Master data"
        subtitle="Read from the existing application through its API. NPS stores only the IDs and never edits these records."
        actions={<span className="master-readonly-badge">read-only</span>}
      />

      {errorMessage ? (
        <div className="master-error-banner" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <section className="master-panel" aria-busy="true">
          <p className="master-muted">Loading master data…</p>
        </section>
      ) : (
        <div className="master-stack">
          <section className="master-coe-grid" aria-label="CoE summary">
            {visibleCoes.map((coe) => {
              const coeScopes = visibleScopes.filter(
                (s) => Number(s.coeId) === Number(coe.id),
              )
              const labsCount = coeScopes.reduce(
                (sum, s) => sum + Number(s.labsCount || 0),
                0,
              )
              return (
                <article key={coe.id} className="master-panel">
                  <h2 className="master-card-title">{coe.name}</h2>
                  <p className="master-muted">
                    CoE #{coe.id} · {coeScopes.length}{' '}
                    {coeScopes.length === 1 ? 'scope' : 'scopes'} · {labsCount} labs
                  </p>
                </article>
              )
            })}
          </section>

          <section className="master-panel">
            <div className="master-panel-head">
              <h2>Common lists</h2>
              <span className="master-muted">Shared by all CoEs</span>
            </div>
            <dl className="master-kv">
              <dt>Lab types</dt>
              <dd className="master-chips">
                {options.labTypes.map((lt) => (
                  <span key={lt.id} className="master-chip">
                    {lt.name}
                  </span>
                ))}
              </dd>

              <dt>Academic years</dt>
              <dd className="master-chips">
                {options.academicYears.map((ay) => (
                  <span key={ay.id} className="master-chip">
                    {ay.name}
                  </span>
                ))}
              </dd>

              <dt>Semesters</dt>
              <dd className="master-chips">
                {options.semesters.map((sem) => (
                  <span key={sem.id} className="master-chip">
                    {sem.name}
                  </span>
                ))}
              </dd>
            </dl>
          </section>

          <section className="master-panel">
            <div className="master-panel-head">
              <h2>Labs by lab type</h2>
              <span className="master-muted">Lab types are common to all CoEs</span>
            </div>
            <div className="master-table-wrap">
              <table className="master-table">
                <thead>
                  <tr>
                    <th>LAB TYPE</th>
                    {visibleCoes.map((coe) => (
                      <th key={coe.id} className="r">
                        {coe.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {options.labTypes.map((lt) => (
                    <tr key={lt.id}>
                      <td className="master-cell-strong">{lt.name}</td>
                      {visibleCoes.map((coe) => {
                        const count = visibleScopes
                          .filter(
                            (s) =>
                              Number(s.coeId) === Number(coe.id) &&
                              Number(s.labTypeId) === Number(lt.id),
                          )
                          .reduce((sum, s) => sum + Number(s.labsCount || 0), 0)
                        return (
                          <td key={coe.id} className="r">
                            {count} labs
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="master-bottom-grid">
            <section className="master-panel">
              <div className="master-panel-head">
                <h2>Scopes</h2>
                <span className="master-muted">Click a row to view its labs</span>
              </div>
              <div className="master-table-wrap">
                <table className="master-table">
                  <thead>
                    <tr>
                      <th>COE</th>
                      <th>LAB TYPE</th>
                      <th>AY</th>
                      <th>SEM</th>
                      <th className="r">LABS</th>
                      <th className="r">LEARNERS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleScopes.map((scope) => {
                      const isActive = activeScope?.scopeId === scope.scopeId
                      return (
                        <tr
                          key={scope.scopeId}
                          className={`master-row-click ${
                            isActive ? 'master-row-active' : ''
                          }`}
                          onClick={() => setSelectedScopeId(scope.scopeId)}
                        >
                          <td className="master-cell-strong">{scope.coeName}</td>
                          <td>{scope.labType}</td>
                          <td>{scope.academicYear}</td>
                          <td>{scope.semester}</td>
                          <td className="r">{scope.labsCount}</td>
                          <td className="r">{scope.learnerCount}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="master-panel">
              <div className="master-panel-head">
                <h2>Labs in selected scope</h2>
                {activeScope ? (
                  <span className="master-muted">
                    {activeScope.coeName} · {activeScope.labType} ·{' '}
                    {activeScope.semester}
                  </span>
                ) : null}
              </div>
              {scopeLabs.length === 0 ? (
                <p className="master-muted">No labs found for this scope.</p>
              ) : (
                <div className="master-table-wrap">
                  <table className="master-table">
                    <thead>
                      <tr>
                        <th>LAB CODE</th>
                        <th className="r">LEARNERS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopeLabs.map((lab) => (
                        <tr key={lab.id}>
                          <td className="master-cell-strong">{lab.code}</td>
                          <td className="r">{lab.learnerCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </>
  )
}
