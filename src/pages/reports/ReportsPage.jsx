import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { useAuth } from '../../hooks/useAuth'
import { usePermissions } from '../../hooks/usePermissions'
import {
  fetchFormQuestions,
  fetchProcessingSpec,
  fetchSurveyFormScopes,
} from '../../services/surveyFormService'
import {
  listFormWaves,
  publishWaveReport,
  runWaveAnalysis,
} from '../../services/waveService'
import './ReportsPage.css'

function formatShortDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return 'never'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'never'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatSigned(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—'
  const num = Math.round(Number(val))
  return num > 0 ? `+${num}` : String(num)
}

function getNpsTone(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return 'neutral'
  const num = Number(val)
  if (num >= 30) return 'good'
  if (num >= 0) return 'warn'
  return 'bad'
}

function formatPct(ratio) {
  if (ratio === null || ratio === undefined || Number.isNaN(Number(ratio))) return '—'
  return `${Math.round(Number(ratio) * 100)}%`
}

function analyseWaveResponses(wave, labId = '') {
  const allResponses = Array.isArray(wave?.responses) ? wave.responses : []
  const labs = Array.isArray(wave?.labs) ? wave.labs : []
  const targetLabs = labId
    ? labs.filter((l) => String(l.id) === String(labId))
    : labs

  const filteredResponses = labId
    ? allResponses.filter((r) => String(r.labId) === String(labId))
    : allResponses

  const invited = targetLabs.reduce(
    (sum, l) => sum + Number(l.learnerCount ?? 0),
    0,
  ) || Number(wave?.totalLearners ?? 0)

  const n =
    filteredResponses.length > 0
      ? filteredResponses.length
      : !labId
        ? Number(wave?.responsesCount ?? 0)
        : 0

  const rate = invited > 0 ? n / invited : 0

  // Score distribution across 0..10
  const dist = {}
  for (let i = 0; i <= 10; i += 1) {
    dist[i] = 0
  }

  const scores = filteredResponses
    .map((r) => Number(r?.npsScore))
    .filter((s) => !Number.isNaN(s) && s >= 0 && s <= 10)

  scores.forEach((s) => {
    const rounded = Math.round(s)
    dist[rounded] = (dist[rounded] || 0) + 1
  })

  const promoters = scores.filter((s) => s >= 9).length
  const detractors = scores.filter((s) => s <= 6).length
  const passives = scores.length - promoters - detractors
  const mean =
    scores.length > 0
      ? scores.reduce((sum, s) => sum + s, 0) / scores.length
      : null

  let npsValue = null
  if (scores.length > 0) {
    npsValue = Math.round(((promoters - detractors) / scores.length) * 100)
  } else if (
    !labId &&
    wave?.nps !== null &&
    wave?.nps !== undefined &&
    !Number.isNaN(Number(wave.nps))
  ) {
    npsValue = Number(wave.nps)
  }

  return {
    n,
    invited,
    rate,
    responses: filteredResponses,
    nps: {
      n: scores.length || (npsValue !== null ? n : 0),
      value: npsValue,
      promoters,
      passives,
      detractors,
      mean,
      aboveEightCount: scores.filter((s) => s >= 8).length,
      dist,
      pmin: 9,
      dmax: 6,
    },
  }
}

function NpsScoreSection({ analysis }) {
  const { nps } = analysis
  if (!nps || (nps.n === 0 && nps.value === null)) {
    return (
      <div className="reports-panel reports-empty-box">
        <p>No scored NPS answers yet for this selection.</p>
      </div>
    )
  }

  const denom = nps.n || 1
  const distKeys = Object.keys(nps.dist).map(Number)
  const maxCount = Math.max(1, ...Object.values(nps.dist))
  const yMax = Math.max(4, Math.ceil(maxCount / 4) * 4)

  const width = 520
  const height = 190
  const padLeft = 30
  const padBottom = 34
  const padTop = 16
  const barWidth = (width - padLeft - 8) / distKeys.length
  const toY = (v) => padTop + (1 - v / yMax) * (height - padTop - padBottom)

  const barColor = (score) => {
    if (score >= nps.pmin) return '#16a34a'
    if (score <= nps.dmax) return '#dc2626'
    return '#d97706'
  }

  return (
    <div className="reports-main-grid">
      <article className="reports-panel">
        <div className="reports-panel-head">
          <h2>Net Promoter Score</h2>
          <span className="reports-muted-sm">{nps.n} answers</span>
        </div>

        <div className="reports-nps-hero">
          <strong className={`reports-nps-big reports-nps--${getNpsTone(nps.value)}`}>
            {formatSigned(nps.value)}
          </strong>
          <span className="reports-muted-sm">
            % promoters ({formatPct(nps.promoters / denom)}) minus % detractors (
            {formatPct(nps.detractors / denom)})
          </span>
        </div>

        <div className="reports-gauge-wrap">
          <div className="reports-gauge">
            <span
              className="reports-gauge-marker"
              style={{
                left: `${Math.max(0, Math.min(100, ((nps.value ?? 0) + 100) / 2))}%`,
              }}
            >
              {formatSigned(nps.value)}
            </span>
          </div>
          <div className="reports-gauge-scale">
            <span>−100</span>
            <span>0</span>
            <span>+100</span>
          </div>
        </div>

        <div className="reports-band" aria-label="Detractors, passives, and promoters share">
          <span
            style={{
              width: `${(nps.detractors / denom) * 100}%`,
              backgroundColor: '#dc2626',
            }}
          />
          <span
            style={{
              width: `${(nps.passives / denom) * 100}%`,
              backgroundColor: '#d97706',
            }}
          />
          <span
            style={{
              width: `${(nps.promoters / denom) * 100}%`,
              backgroundColor: '#16a34a',
            }}
          />
        </div>

        <div className="reports-legend">
          <span>
            <i style={{ backgroundColor: '#dc2626' }} /> Detractors {nps.detractors} ·{' '}
            {formatPct(nps.detractors / denom)}
          </span>
          <span>
            <i style={{ backgroundColor: '#d97706' }} /> Passives {nps.passives} ·{' '}
            {formatPct(nps.passives / denom)}
          </span>
          <span>
            <i style={{ backgroundColor: '#16a34a' }} /> Promoters {nps.promoters} ·{' '}
            {formatPct(nps.promoters / denom)}
          </span>
        </div>

        <div className="reports-mini-kpis">
          <div className="reports-mini-kpi">
            <span className="reports-mini-kpi-label">Mean score</span>
            <strong className="reports-mini-kpi-val">
              {nps.mean !== null ? nps.mean.toFixed(1) : '—'}
            </strong>
          </div>
          <div className="reports-mini-kpi">
            <span className="reports-mini-kpi-label">Scored 8+</span>
            <strong className="reports-mini-kpi-val">
              {nps.aboveEightCount}{' '}
              <span className="reports-muted-sm">({formatPct(nps.aboveEightCount / denom)})</span>
            </strong>
          </div>
        </div>
      </article>

      <article className="reports-panel">
        <div className="reports-panel-head">
          <h2>Score distribution</h2>
        </div>
        <div className="reports-chart-scroll">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="reports-dist-svg"
            role="img"
            aria-label="Score distribution bar chart"
          >
            {[0, yMax / 2, yMax].map((tick) => (
              <g key={tick}>
                <line
                  x1={padLeft}
                  x2={width - 8}
                  y1={toY(tick)}
                  y2={toY(tick)}
                  stroke="#e2e8f0"
                  strokeDasharray="3 4"
                />
                <text
                  x={padLeft - 6}
                  y={toY(tick) + 4}
                  textAnchor="end"
                  className="reports-svg-axis"
                >
                  {tick}
                </text>
              </g>
            ))}

            {distKeys.map((score, idx) => {
              const count = nps.dist[score] || 0
              const x = padLeft + idx * barWidth + 3
              const y = toY(count)
              const h = Math.max(0, height - padBottom - y)
              return (
                <g key={score}>
                  <rect
                    x={x}
                    y={y}
                    width={Math.max(4, barWidth - 6)}
                    height={h}
                    rx="3"
                    fill={barColor(score)}
                  />
                  {count > 0 ? (
                    <text
                      x={padLeft + idx * barWidth + barWidth / 2}
                      y={y - 5}
                      textAnchor="middle"
                      className="reports-svg-label"
                    >
                      {count}
                    </text>
                  ) : null}
                  <text
                    x={padLeft + idx * barWidth + barWidth / 2}
                    y={height - 14}
                    textAnchor="middle"
                    className="reports-svg-label"
                  >
                    {score}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
        <p className="reports-muted-sm">
          Detractors 0–{nps.dmax}, passives {nps.dmax + 1}–{nps.pmin - 1}, promoters{' '}
          {nps.pmin}–10.
        </p>
      </article>
    </div>
  )
}

function QuestionBreakdownCard({ question, responses }) {
  const answers = responses
    .map((r) => r?.answers?.[question.questionId] ?? r?.answers?.[question.code])
    .filter((v) => v !== undefined && v !== null && v !== '')

  return (
    <article className="reports-panel">
      <div className="reports-panel-head">
        <h3>{question.effectiveText || question.originalText}</h3>
        <span className="reports-type-tag">{question.typeLabel || question.type}</span>
      </div>
      {answers.length === 0 ? (
        <p className="reports-muted-sm">
          {responses.length === 0
            ? 'No learner responses recorded for this wave yet.'
            : `${responses.length} response(s) recorded; item-level breakdown is available once per-question answers are submitted.`}
        </p>
      ) : (
        <div className="reports-answers-list">
          {answers.slice(0, 5).map((ans, idx) => (
            <div key={idx} className="reports-quote">
              “{typeof ans === 'object' ? JSON.stringify(ans) : String(ans)}”
            </div>
          ))}
        </div>
      )}
    </article>
  )
}

/**
 * Reports page aligned with Prototype #reports.
 * Uses live backend forms/questions/processing spec combined with wave state.
 */
export function ReportsPage() {
  const { currentUser } = useAuth()
  const { isCoeAdmin, userCoeId } = usePermissions()
  const actorName = currentUser?.name || currentUser?.email || 'Admin'

  const [groups, setGroups] = useState([])
  const [selectedWaveId, setSelectedWaveId] = useState('')
  const [selectedLabId, setSelectedLabId] = useState('')
  const [sortBy, setSortBy] = useState('nps')
  const [waveRevision, setWaveRevision] = useState(0)

  const [formQuestions, setFormQuestions] = useState([])
  const [processingSpec, setProcessingSpec] = useState(null)

  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadScopes() {
      setIsLoading(true)
      setErrorMessage('')
      try {
        const res = await fetchSurveyFormScopes()
        if (!isMounted) return
        setGroups(Array.isArray(res?.groups) ? res.groups : [])
      } catch (err) {
        if (!isMounted) return
        setErrorMessage(err?.message || 'Unable to load survey reports.')
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    loadScopes()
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

  const waveOptions = useMemo(() => {
    const items = []
    for (const group of visibleGroups) {
      for (const scope of group.scopes || []) {
        if (!scope.form?.id) continue
        const formWaves = listFormWaves(scope.form.id)
        for (const wave of formWaves) {
          const count =
            typeof wave.responsesCount === 'number'
              ? wave.responsesCount
              : Array.isArray(wave.responses)
                ? wave.responses.length
                : 0
          if (count > 0 || String(wave.status).toUpperCase() !== 'CANCELLED') {
            items.push({ wave, form: scope.form, scope })
          }
        }
      }
    }
    return items
  }, [visibleGroups, waveRevision])

  const activeEntry = useMemo(() => {
    if (waveOptions.length === 0) return null
    return (
      waveOptions.find((item) => String(item.wave.id) === String(selectedWaveId)) ||
      waveOptions[0]
    )
  }, [waveOptions, selectedWaveId])

  useEffect(() => {
    if (!activeEntry) return
    setSelectedWaveId(String(activeEntry.wave.id))
  }, [activeEntry?.wave?.id])

  useEffect(() => {
    if (!activeEntry?.form?.id) {
      setFormQuestions([])
      setProcessingSpec(null)
      return
    }
    let isMounted = true
    Promise.all([
      fetchFormQuestions(activeEntry.form.id).catch(() => []),
      fetchProcessingSpec(activeEntry.form.id).catch(() => null),
    ]).then(([qs, spec]) => {
      if (!isMounted) return
      setFormQuestions(qs)
      setProcessingSpec(spec)
    })
    return () => {
      isMounted = false
    }
  }, [activeEntry?.form?.id])

  const waveLabs = activeEntry?.wave?.labs || []
  const validLabId = waveLabs.some((l) => String(l.id) === String(selectedLabId))
    ? selectedLabId
    : ''

  const analysis = useMemo(() => {
    if (!activeEntry) return null
    return analyseWaveResponses(activeEntry.wave, validLabId)
  }, [activeEntry, validLabId])

  const perLabRows = useMemo(() => {
    if (!activeEntry || validLabId) return []
    const rows = waveLabs.map((lab) => {
      const labAnalysis = analyseWaveResponses(activeEntry.wave, lab.id)
      return {
        lab,
        analysis: labAnalysis,
        npsVal: labAnalysis.nps.value,
      }
    })
    rows.sort((a, b) => {
      if (sortBy === 'nps') return (b.npsVal ?? -999) - (a.npsVal ?? -999)
      if (sortBy === 'rate') return b.analysis.rate - a.analysis.rate
      return String(a.lab.code || '').localeCompare(String(b.lab.code || ''))
    })
    return rows
  }, [activeEntry, waveLabs, validLabId, sortBy])

  const handleRunAnalysis = useCallback(() => {
    if (!activeEntry) return
    runWaveAnalysis(activeEntry.wave.id)
    setWaveRevision((v) => v + 1)
  }, [activeEntry])

  const handlePublishReport = useCallback(() => {
    if (!activeEntry) return
    publishWaveReport(activeEntry.wave.id, actorName)
    setWaveRevision((v) => v + 1)
  }, [activeEntry, actorName])

  const isPublished =
    String(activeEntry?.wave?.reportStatus || '').toUpperCase() === 'PUBLISHED'
  const isWaveOpen =
    String(activeEntry?.wave?.status || '').toUpperCase() === 'ACTIVE'

  const headerActions = activeEntry ? (
    <div className="reports-header-actions">
      <span
        className={`reports-status-pill ${
          isPublished ? 'reports-status-pill--published' : 'reports-status-pill--draft'
        }`}
      >
        {isPublished
          ? `Published ${formatShortDate(activeEntry.wave.publishedAt)}`
          : 'Draft report'}
      </span>
      <button
        type="button"
        className="page-action-button page-action-button--secondary"
        onClick={handleRunAnalysis}
      >
        Run analysis again
      </button>
      {isPublished ? (
        <Link
          to="/compare-waves"
          className="page-action-button page-action-button--primary"
        >
          Compare waves
        </Link>
      ) : (
        <button
          type="button"
          className="page-action-button page-action-button--primary"
          disabled={isWaveOpen}
          title={isWaveOpen ? 'Publish once the wave has closed' : 'Publish this wave report'}
          onClick={handlePublishReport}
        >
          Publish report
        </button>
      )}
    </div>
  ) : null

  return (
    <>
      <PageHeader
        title="Report"
        subtitle="Computed from the form's processing spec for one wave. Filter to a single lab, or see every lab side by side."
        actions={headerActions}
      />

      {errorMessage ? (
        <div className="reports-error-banner" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <section className="reports-panel reports-empty-box" aria-busy="true">
          <p>Loading wave reports…</p>
        </section>
      ) : !activeEntry ? (
        <section className="reports-panel reports-empty-box">
          <p>
            No wave in your visible CoEs has been released yet. Release a wave from{' '}
            <Link to="/survey-forms">Survey forms</Link> to view reports.
          </p>
        </section>
      ) : (
        <div className="reports-stack">
          <section className="reports-panel">
            <div className="reports-filters-grid">
              <label className="reports-field">
                <span>Survey and wave</span>
                <select
                  value={activeEntry.wave.id}
                  onChange={(e) => {
                    setSelectedWaveId(e.target.value)
                    setSelectedLabId('')
                  }}
                >
                  {waveOptions.map((item) => (
                    <option key={item.wave.id} value={item.wave.id}>
                      {item.form.name} · {item.wave.label || `Wave ${item.wave.waveNumber || 1}`} (
                      {String(item.wave.status || 'DRAFT').toLowerCase()})
                    </option>
                  ))}
                </select>
              </label>

              <label className="reports-field">
                <span>Lab</span>
                <select
                  value={validLabId}
                  onChange={(e) => setSelectedLabId(e.target.value)}
                >
                  <option value="">All {waveLabs.length} labs</option>
                  {waveLabs.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.code}
                    </option>
                  ))}
                </select>
              </label>

              <div className="reports-filter-meta">
                <div>
                  {activeEntry.scope.coeName} · {activeEntry.scope.labType} ·{' '}
                  {activeEntry.scope.academicYear} · {activeEntry.scope.semester}
                </div>
                <div>
                  Analysis run {formatDateTime(activeEntry.wave.analysisAt)} ·{' '}
                  {analysis.n} of {analysis.invited} responded ({formatPct(analysis.rate)})
                </div>
              </div>
            </div>
          </section>

          <NpsScoreSection analysis={analysis} />

          {perLabRows.length > 0 ? (
            <section className="reports-panel">
              <div className="reports-panel-head">
                <h2>By lab</h2>
                <div className="reports-sort-row">
                  <span className="reports-muted-sm">Sort</span>
                  {[
                    ['nps', 'NPS'],
                    ['rate', 'Response rate'],
                    ['name', 'Lab'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`reports-sort-btn ${
                        sortBy === key ? 'reports-sort-btn--active' : ''
                      }`}
                      onClick={() => setSortBy(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="reports-table-wrap">
                <table className="reports-table">
                  <thead>
                    <tr>
                      <th>LAB</th>
                      <th className="r">RESPONSES</th>
                      <th className="r">RATE</th>
                      <th className="r">PROMOTERS</th>
                      <th className="r">DETRACTORS</th>
                      <th className="r">NPS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perLabRows.map(({ lab, analysis: labA, npsVal }) => {
                      const denom = labA.nps.n || 1
                      return (
                        <tr
                          key={lab.id}
                          className="reports-row-click"
                          onClick={() => setSelectedLabId(String(lab.id))}
                          title={`Filter report to ${lab.code}`}
                        >
                          <td className="reports-cell-strong">{lab.code}</td>
                          <td className="r">
                            {labA.n} / {labA.invited}
                          </td>
                          <td className="r">{formatPct(labA.rate)}</td>
                          <td className="r">
                            {labA.nps.n ? formatPct(labA.nps.promoters / denom) : '—'}
                          </td>
                          <td className="r">
                            {labA.nps.n ? formatPct(labA.nps.detractors / denom) : '—'}
                          </td>
                          <td className={`r reports-nps-cell reports-nps--${getNpsTone(npsVal)}`}>
                            {formatSigned(npsVal)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {formQuestions.filter((q) => !q.nps).length > 0 ? (
            <section className="reports-questions-grid">
              {formQuestions
                .filter((q) => !q.nps)
                .map((q) => (
                  <QuestionBreakdownCard
                    key={q.formQuestionId || q.questionId}
                    question={q}
                    responses={analysis.responses}
                  />
                ))}
            </section>
          ) : null}

          <section className="reports-panel">
            <details>
              <summary className="reports-details-summary">
                Processing spec used for this analysis
              </summary>
              <pre className="reports-json-pre">
                {JSON.stringify(
                  processingSpec || { formId: activeEntry.form.id, fields: [] },
                  null,
                  2,
                )}
              </pre>
            </details>
          </section>
        </div>
      )}
    </>
  )
}
