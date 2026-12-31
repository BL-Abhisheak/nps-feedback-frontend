import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { usePermissions } from '../../hooks/usePermissions'
import { fetchSurveyFormScopes } from '../../services/surveyFormService'
import { listFormWaves } from '../../services/waveService'
import './CompareWavesPage.css'

const SAMPLE_COMPARISON_SURVEYS = [
  {
    id: 'sample-sv-1',
    name: 'Fellowship Semester 3 Session Feedback',
    scopeLabel: 'Chitkara-CHT · Fellowship · AY 2025-29 · Sem 3',
    labsCount: 4,
    waves: [
      {
        id: 'w1',
        no: 1,
        start: '2026-09-14',
        formVersion: 1,
        status: 'CLOSED',
        nps: 24,
        answers: 52,
        invited: 59,
        promotersPct: 46,
        detractorsPct: 22,
        meanScore: 7.6,
        coverage: [
          { row: 'Concepts explained clearly', pct: 78 },
          { row: 'Hands-on exercises completed', pct: 71 },
          { row: 'Doubts resolved in session', pct: 82 },
        ],
        aiSummary:
          'Learners appreciated the structured pace and mentor guidance, though several asked for more debugging time during labs.',
      },
      {
        id: 'w2',
        no: 2,
        start: '2026-10-12',
        formVersion: 1,
        status: 'CLOSED',
        nps: 34,
        answers: 55,
        invited: 59,
        promotersPct: 53,
        detractorsPct: 19,
        meanScore: 8.1,
        coverage: [
          { row: 'Concepts explained clearly', pct: 85 },
          { row: 'Hands-on exercises completed', pct: 79 },
          { row: 'Doubts resolved in session', pct: 86 },
        ],
        aiSummary:
          'Extra guided practice improved confidence across batches; a few learners requested recap notes after sessions.',
      },
      {
        id: 'w3',
        no: 3,
        start: '2026-11-09',
        formVersion: 2,
        status: 'ACTIVE',
        nps: 42,
        answers: 56,
        invited: 59,
        promotersPct: 59,
        detractorsPct: 17,
        meanScore: 8.5,
        coverage: [
          { row: 'Concepts explained clearly', pct: 91 },
          { row: 'Hands-on exercises completed', pct: 86 },
          { row: 'Doubts resolved in session', pct: 90 },
        ],
        aiSummary:
          'Strong positive feedback on live code walkthroughs and mentor feedback loops; minor pacing requests on advanced topics.',
      },
    ],
    labs: [
      { code: 'B1P1', mentor: 'Aarav Mehta', byWave: { w1: 18, w2: 31, w3: 46 } },
      { code: 'B1P2', mentor: 'Neha Kulkarni', byWave: { w1: 29, w2: 38, w3: 47 } },
      { code: 'B1P3', mentor: 'Rohan Joshi', byWave: { w1: 21, w2: 28, w3: 33 } },
      { code: 'B1P4', mentor: 'Priya Nair', byWave: { w1: 27, w2: 39, w3: 41 } },
    ],
  },
]

function formatSigned(val) {
  if (val === null || val === undefined) return '–'
  return val > 0 ? `+${val}` : String(val)
}

function npsToneClass(val) {
  if (val === null || val === undefined) return ''
  if (val >= 30) return 'compare-nps--prom'
  if (val >= 0) return 'compare-nps--pass'
  return 'compare-nps--det'
}

function DeltaBadge({ from, to, unit = '', invertGood = false }) {
  if (from === null || from === undefined || to === null || to === undefined) {
    return <span className="compare-muted">–</span>
  }
  const diff = Math.round((to - from) * 10) / 10
  if (diff === 0) return <span className="compare-muted">0{unit}</span>
  const isGood = invertGood ? diff < 0 : diff > 0
  return (
    <span className={isGood ? 'compare-delta-up' : 'compare-delta-down'}>
      {diff > 0 ? '▲ +' : '▼ '}
      {Math.abs(diff)}
      {unit}
    </span>
  )
}

/**
 * Builds comparison survey entries from live survey scopes and their released
 * (non-cancelled) waves stored in waveService.
 */
function buildLiveComparisonSurveys(visibleScopes) {
  const eligible = []
  let formsCount = 0
  let singleWaveFormsCount = 0

  visibleScopes.forEach((group) => {
    group.scopes.forEach((scope) => {
      const form = scope.form
      if (!form) return
      formsCount += 1

      const waves = listFormWaves(form.id).filter(
        (w) => String(w.status ?? '').toUpperCase() !== 'CANCELLED',
      )
      if (waves.length === 1) {
        singleWaveFormsCount += 1
      }
      if (waves.length < 2) return

      const labMap = new Map()
      const mappedWaves = waves.map((w) => {
        const waveLabs = Array.isArray(w.labs) ? w.labs : []
        const invitedFromLabs = waveLabs.reduce(
          (sum, lab) => sum + Number(lab.learnerCount ?? 0),
          0,
        )
        waveLabs.forEach((lab) => {
          const code = lab.code ?? `Lab ${lab.id}`
          if (!labMap.has(code)) {
            labMap.set(code, {
              code,
              mentor: lab.mentorName ?? '–',
              byWave: {},
            })
          }
          const entry = labMap.get(code)
          if (entry.mentor === '–' && lab.mentorName) {
            entry.mentor = lab.mentorName
          }
          entry.byWave[w.id] = lab.nps ?? null
        })

        const numericLabNps = waveLabs
          .map((lab) => lab.nps)
          .filter((val) => typeof val === 'number' && !Number.isNaN(val))
        const computedNps =
          typeof w.nps === 'number'
            ? w.nps
            : numericLabNps.length > 0
              ? Math.round(
                  numericLabNps.reduce((sum, val) => sum + val, 0) /
                    numericLabNps.length,
                )
              : null

        return {
          id: String(w.id),
          no: Number(w.no),
          start: w.startDate || (w.createdAt ? w.createdAt.slice(0, 10) : '–'),
          formVersion: Number(w.formVersion ?? form.version ?? 1),
          status: String(w.status ?? 'ACTIVE').toUpperCase(),
          nps: computedNps,
          answers: Number(w.responsesCount ?? 0),
          invited: invitedFromLabs > 0 ? invitedFromLabs : Number(scope.learnerCount ?? 0),
          promotersPct: typeof w.promotersPct === 'number' ? w.promotersPct : null,
          detractorsPct: typeof w.detractorsPct === 'number' ? w.detractorsPct : null,
          meanScore: typeof w.meanScore === 'number' ? w.meanScore : null,
          coverage: Array.isArray(w.coverage) ? w.coverage : [],
          aiSummary: w.aiSummary ?? '',
        }
      })

      const scopeLabel = [
        scope.coeName,
        scope.labType,
        scope.academicYear,
        scope.semester,
      ]
        .filter(Boolean)
        .join(' · ')

      eligible.push({
        id: String(form.id),
        name: form.name || form.title || `Survey #${form.id}`,
        scopeLabel,
        labsCount: labMap.size > 0 ? labMap.size : Number(scope.labsCount ?? 0),
        waves: mappedWaves,
        labs: Array.from(labMap.values()),
      })
    })
  })

  return { eligible, formsCount, singleWaveFormsCount }
}

/**
 * Compare waves view matching the prototype's #compare page.
 * Loads surveys with 2+ waves from waveService + surveyFormService,
 * and supports prototype sample-data preview when needed.
 */
export function CompareWavesPage() {
  const { isCoeAdmin, userCoeId } = usePermissions()
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [backendSurveysCount, setBackendSurveysCount] = useState(0)
  const [singleWaveCount, setSingleWaveCount] = useState(0)
  const [liveSurveys, setLiveSurveys] = useState([])
  const [useSamplePreview, setUseSamplePreview] = useState(false)

  const [selectedSurveyId, setSelectedSurveyId] = useState('')
  const [waveAId, setWaveAId] = useState('')
  const [waveBId, setWaveBId] = useState('')

  const loadForms = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const { groups } = await fetchSurveyFormScopes()
      const visible =
        isCoeAdmin && userCoeId
          ? groups.filter((g) => String(g.coeId) === String(userCoeId))
          : groups
      const { eligible, formsCount, singleWaveFormsCount } =
        buildLiveComparisonSurveys(visible)
      setBackendSurveysCount(formsCount)
      setSingleWaveCount(singleWaveFormsCount)
      setLiveSurveys(eligible)
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load surveys for wave comparison.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [isCoeAdmin, userCoeId])

  useEffect(() => {
    loadForms()
  }, [loadForms])

  const eligibleSurveys = useMemo(
    () => (useSamplePreview ? SAMPLE_COMPARISON_SURVEYS : liveSurveys),
    [useSamplePreview, liveSurveys],
  )

  const activeSurvey = useMemo(
    () =>
      eligibleSurveys.find((s) => s.id === selectedSurveyId) ??
      eligibleSurveys[0] ??
      null,
    [eligibleSurveys, selectedSurveyId],
  )

  const waveA = useMemo(() => {
    if (!activeSurvey) return null
    return (
      activeSurvey.waves.find((w) => w.id === waveAId) ??
      activeSurvey.waves[0] ??
      null
    )
  }, [activeSurvey, waveAId])

  const waveB = useMemo(() => {
    if (!activeSurvey) return null
    return (
      activeSurvey.waves.find((w) => w.id === waveBId) ??
      activeSurvey.waves[activeSurvey.waves.length - 1] ??
      null
    )
  }, [activeSurvey, waveBId])

  return (
    <>
      <PageHeader
        title="Compare waves"
        subtitle="Waves of one survey share the same mapped questions, so every metric lines up. Differences are Wave B minus Wave A."
        actions={
          useSamplePreview ? (
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={() => {
                setUseSamplePreview(false)
                setSelectedSurveyId('')
                setWaveAId('')
                setWaveBId('')
              }}
            >
              Exit sample preview
            </button>
          ) : liveSurveys.length > 0 ? (
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={() => {
                setUseSamplePreview(true)
                setSelectedSurveyId('')
                setWaveAId('')
                setWaveBId('')
              }}
            >
              Preview sample data
            </button>
          ) : null
        }
      />

      {isLoading ? (
        <section className="survey-state-card" aria-busy="true">
          <p className="survey-state-text">Checking surveys and waves...</p>
        </section>
      ) : loadError ? (
        <section className="survey-state-card" role="alert">
          <p className="survey-state-error">{loadError}</p>
          <button
            type="button"
            className="page-action-button page-action-button--secondary"
            onClick={loadForms}
          >
            Retry
          </button>
        </section>
      ) : !activeSurvey || !waveA || !waveB ? (
        <section className="survey-state-card">
          <p className="survey-state-text">
            Comparison needs a survey form with at least two waves released.
          </p>
          <p className="compare-backend-note">
            {singleWaveCount > 0
              ? `${singleWaveCount} survey ${singleWaveCount === 1 ? 'form has' : 'forms have'} 1 wave so far. Release Wave 2 on that survey to compare waves.`
              : backendSurveysCount > 0
                ? `${backendSurveysCount} survey ${backendSurveysCount === 1 ? 'form exists' : 'forms exist'} in your scope. Open a form, assign labs, and release at least two waves to compare them here.`
                : 'Create a survey form first, assign labs, and release at least two waves to compare them here.'}
          </p>
          <div className="compare-empty-actions">
            <Link
              to="/survey-forms"
              className="page-action-button page-action-button--primary"
            >
              Go to survey forms
            </Link>
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={() => setUseSamplePreview(true)}
            >
              Preview with sample wave data
            </button>
          </div>
        </section>
      ) : (
        <div className="compare-stack">
          {useSamplePreview ? (
            <div className="create-form-info-banner" role="note">
              Showing prototype sample wave data. Exit sample preview to return to your live waves.
            </div>
          ) : waveA.answers === 0 && waveB.answers === 0 ? (
            <div className="create-form-info-banner" role="note">
              Comparing your released waves (Wave {waveA.no} vs Wave {waveB.no}). Response metrics, session coverage, and AI summaries will populate once learner responses are collected.
            </div>
          ) : null}

          <section className="create-form-card">
            <div className="compare-selector-grid">
              <div className="create-form-field">
                <label className="create-form-label" htmlFor="cmp-sv">
                  Survey
                </label>
                <select
                  id="cmp-sv"
                  className="create-form-control"
                  value={activeSurvey.id}
                  onChange={(e) => {
                    setSelectedSurveyId(e.target.value)
                    setWaveAId('')
                    setWaveBId('')
                  }}
                >
                  {eligibleSurveys.map((sv) => (
                    <option key={sv.id} value={sv.id}>
                      {sv.name} · {sv.scopeLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="create-form-field">
                <label className="create-form-label" htmlFor="cmp-a">
                  Wave A
                </label>
                <select
                  id="cmp-a"
                  className="create-form-control"
                  value={waveA.id}
                  onChange={(e) => setWaveAId(e.target.value)}
                >
                  {activeSurvey.waves.map((w) => (
                    <option key={w.id} value={w.id}>
                      Wave {w.no} · {w.start} · form v{w.formVersion}
                    </option>
                  ))}
                </select>
              </div>

              <div className="create-form-field">
                <label className="create-form-label" htmlFor="cmp-b">
                  Wave B
                </label>
                <select
                  id="cmp-b"
                  className="create-form-control"
                  value={waveB.id}
                  onChange={(e) => setWaveBId(e.target.value)}
                >
                  {activeSurvey.waves.map((w) => (
                    <option key={w.id} value={w.id}>
                      Wave {w.no} · {w.start} · form v{w.formVersion}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {waveA.formVersion !== waveB.formVersion ? (
              <div className="create-form-info-banner" style={{ marginTop: '12px' }}>
                <strong>
                  Different form versions (v{waveA.formVersion} and v{waveB.formVersion}).
                </strong>{' '}
                Questions are matched by their bank mapping, so reworded questions still compare.
              </div>
            ) : null}
          </section>

          <section className="compare-kpi-grid">
            <div className="form-detail-stat">
              <span className="form-detail-stat-label">NPS · wave {waveA.no}</span>
              <span className={`form-detail-stat-value ${npsToneClass(waveA.nps)}`}>
                {formatSigned(waveA.nps)}
              </span>
              <span className="form-detail-stat-note">{waveA.answers} answers</span>
            </div>

            <div className="form-detail-stat">
              <span className="form-detail-stat-label">NPS · wave {waveB.no}</span>
              <span className={`form-detail-stat-value ${npsToneClass(waveB.nps)}`}>
                {formatSigned(waveB.nps)}
              </span>
              <span className="form-detail-stat-note">
                {waveB.answers} answers
                {waveB.status === 'ACTIVE' ? ', wave still open' : ''}
              </span>
            </div>

            <div className="form-detail-stat">
              <span className="form-detail-stat-label">Change</span>
              <span className="form-detail-stat-value">
                <DeltaBadge from={waveA.nps} to={waveB.nps} unit=" pts" />
              </span>
              <span className="form-detail-stat-note">
                across {activeSurvey.labsCount} labs
              </span>
            </div>
          </section>

          <div className="compare-two-col">
            <section className="create-form-card">
              <h2 className="create-form-section-title">Key metrics</h2>
              <div className="survey-table-scroll">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">METRIC</th>
                      <th scope="col" className="survey-col-numeric">Wave {waveA.no}</th>
                      <th scope="col" className="survey-col-numeric">Wave {waveB.no}</th>
                      <th scope="col" className="survey-col-numeric">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Responses</td>
                      <td className="survey-col-numeric">{waveA.answers}</td>
                      <td className="survey-col-numeric">{waveB.answers}</td>
                      <td className="survey-col-numeric">
                        <DeltaBadge from={waveA.answers} to={waveB.answers} />
                      </td>
                    </tr>
                    <tr>
                      <td>Response rate</td>
                      <td className="survey-col-numeric">
                        {waveA.invited > 0
                          ? `${Math.round((waveA.answers / waveA.invited) * 100)}%`
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        {waveB.invited > 0
                          ? `${Math.round((waveB.answers / waveB.invited) * 100)}%`
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        <DeltaBadge
                          from={
                            waveA.invited > 0
                              ? Math.round((waveA.answers / waveA.invited) * 100)
                              : null
                          }
                          to={
                            waveB.invited > 0
                              ? Math.round((waveB.answers / waveB.invited) * 100)
                              : null
                          }
                          unit=" pts"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td>Promoters</td>
                      <td className="survey-col-numeric">
                        {waveA.promotersPct !== null && waveA.promotersPct !== undefined
                          ? `${waveA.promotersPct}%`
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        {waveB.promotersPct !== null && waveB.promotersPct !== undefined
                          ? `${waveB.promotersPct}%`
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        <DeltaBadge
                          from={waveA.promotersPct}
                          to={waveB.promotersPct}
                          unit=" pts"
                        />
                      </td>
                    </tr>
                    <tr>
                      <td>Detractors</td>
                      <td className="survey-col-numeric">
                        {waveA.detractorsPct !== null && waveA.detractorsPct !== undefined
                          ? `${waveA.detractorsPct}%`
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        {waveB.detractorsPct !== null && waveB.detractorsPct !== undefined
                          ? `${waveB.detractorsPct}%`
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        <DeltaBadge
                          from={waveA.detractorsPct}
                          to={waveB.detractorsPct}
                          unit=" pts"
                          invertGood
                        />
                      </td>
                    </tr>
                    <tr>
                      <td>Mean score</td>
                      <td className="survey-col-numeric">
                        {typeof waveA.meanScore === 'number'
                          ? waveA.meanScore.toFixed(1)
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        {typeof waveB.meanScore === 'number'
                          ? waveB.meanScore.toFixed(1)
                          : '–'}
                      </td>
                      <td className="survey-col-numeric">
                        <DeltaBadge from={waveA.meanScore} to={waveB.meanScore} />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="create-form-card">
              <h2 className="create-form-section-title">Session coverage, % Yes</h2>
              {waveA.coverage.length > 0 ? (
                <div className="compare-coverage-list">
                  {waveA.coverage.map((item, idx) => {
                    const itemB = waveB.coverage[idx]
                    return (
                      <div key={item.row} className="compare-coverage-row">
                        <div className="compare-coverage-label">{item.row}</div>
                        <div className="compare-coverage-values">
                          <span className="compare-muted">
                            {item.pct}% → {itemB?.pct ?? '–'}%
                          </span>
                          <DeltaBadge
                            from={item.pct}
                            to={itemB?.pct}
                            unit=" pts"
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="compare-muted">
                  No session coverage responses recorded for these waves yet.
                </p>
              )}
            </section>
          </div>

          <section className="create-form-card">
            <div className="form-preview-toolbar">
              <h2 className="create-form-section-title">NPS by lab across all waves</h2>
              <span className="form-preview-subtitle">
                Change column is wave {waveB.no} minus wave {waveA.no}
              </span>
            </div>
            {activeSurvey.labs.length > 0 ? (
              <div className="survey-table-scroll">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">LAB</th>
                      <th scope="col">MENTOR</th>
                      {activeSurvey.waves.map((w) => (
                        <th key={w.id} scope="col" className="survey-col-numeric">
                          W{w.no}
                        </th>
                      ))}
                      <th scope="col" className="survey-col-numeric">CHANGE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSurvey.labs.map((lab) => {
                      const va = lab.byWave[waveA.id]
                      const vb = lab.byWave[waveB.id]
                      return (
                        <tr key={lab.code}>
                          <td className="survey-cell-strong">{lab.code}</td>
                          <td>{lab.mentor}</td>
                          {activeSurvey.waves.map((w) => {
                            const val = lab.byWave[w.id]
                            return (
                              <td
                                key={w.id}
                                className={`survey-col-numeric compare-heat-cell ${npsToneClass(val)}`}
                              >
                                {formatSigned(val)}
                              </td>
                            )
                          })}
                          <td className="survey-col-numeric">
                            <DeltaBadge from={va} to={vb} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="compare-muted">No labs assigned to these waves yet.</p>
            )}
          </section>

          <section className="create-form-card">
            <h2 className="create-form-section-title">Open feedback AI summaries</h2>
            <div className="compare-two-col">
              <div className="compare-ai-box">
                <div className="compare-ai-label">Wave {waveA.no} · AI summary</div>
                <p className="compare-ai-text">
                  {waveA.aiSummary ||
                    'No open-feedback AI summary available yet (waiting for learner responses).'}
                </p>
              </div>
              <div className="compare-ai-box">
                <div className="compare-ai-label">Wave {waveB.no} · AI summary</div>
                <p className="compare-ai-text">
                  {waveB.aiSummary ||
                    'No open-feedback AI summary available yet (waiting for learner responses).'}
                </p>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
