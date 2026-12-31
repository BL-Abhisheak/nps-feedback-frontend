import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../components/common/PageHeader'
import { useAuth } from '../../hooks/useAuth'
import { usePermissions } from '../../hooks/usePermissions'
import { fetchSurveyFormScopes } from '../../services/surveyFormService'
import { listFormWaves } from '../../services/waveService'
import './DashboardPage.css'

function formatToday() {
  return new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function formatShortDateTime(value) {
  if (!value) return 'Recently'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently'
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatNps(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  const num = Math.round(Number(value))
  return num > 0 ? `+${num}` : String(num)
}

function getNpsTone(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return 'neutral'
  }
  const num = Number(value)
  if (num >= 30) return 'good'
  if (num >= 0) return 'warn'
  return 'bad'
}

function computeWaveNps(wave) {
  if (wave?.nps !== null && wave?.nps !== undefined && !Number.isNaN(Number(wave.nps))) {
    return Number(wave.nps)
  }
  const responses = Array.isArray(wave?.responses) ? wave.responses : []
  const scores = responses
    .map((item) => Number(item?.npsScore))
    .filter((score) => !Number.isNaN(score))
  if (scores.length === 0) return null
  const promoters = scores.filter((score) => score >= 9).length
  const detractors = scores.filter((score) => score <= 6).length
  return Math.round(((promoters - detractors) / scores.length) * 100)
}

function getWaveResponseCount(wave) {
  if (typeof wave?.responsesCount === 'number') return wave.responsesCount
  if (Array.isArray(wave?.responses)) return wave.responses.length
  return 0
}

function renderWaveStatusBadge(status) {
  const normalized = String(status || 'DRAFT').toUpperCase()
  const map = {
    ACTIVE: { label: 'Open', tone: 'open' },
    OPEN: { label: 'Open', tone: 'open' },
    ON_HOLD: { label: 'On hold', tone: 'hold' },
    CLOSED: { label: 'Closed', tone: 'closed' },
    CANCELLED: { label: 'Cancelled', tone: 'cancelled' },
    DRAFT: { label: 'Draft', tone: 'draft' },
  }
  const info = map[normalized] || { label: normalized, tone: 'draft' }
  return (
    <span className={`dashboard-status-pill dashboard-status-pill--${info.tone}`}>
      {info.label}
    </span>
  )
}

function NpsTrendChart({ points }) {
  if (!points || points.length < 2) {
    return (
      <div className="dashboard-panel-empty">
        <p>Wave NPS trend chart will display once at least 2 waves have responses.</p>
      </div>
    )
  }

  const width = 600
  const height = 190
  const padLeft = 40
  const padRight = 24
  const padTop = 24
  const padBottom = 34
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom

  const values = points.map((p) => p.nps)
  const minVal = Math.min(-100, Math.min(...values) - 10)
  const maxVal = Math.max(100, Math.max(...values) + 10)
  const range = maxVal - minVal || 1

  const toX = (idx) =>
    points.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (points.length - 1)) * plotW
  const toY = (val) => padTop + ((maxVal - val) / range) * plotH

  const coords = points.map((pt, idx) => ({
    ...pt,
    x: toX(idx),
    y: toY(pt.nps),
  }))

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const areaPath = [
    `M ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)}`,
    ...coords.map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`),
    `L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)}`,
    'Z',
  ].join(' ')

  const zeroY = toY(0)

  return (
    <div className="dashboard-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="dashboard-chart-svg"
        role="img"
        aria-label="NPS by wave line chart"
      >
        <defs>
          <linearGradient id="dashboardNpsGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f766e" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <line
          x1={padLeft}
          y1={padTop}
          x2={width - padRight}
          y2={padTop}
          className="dashboard-chart-grid"
        />
        <line
          x1={padLeft}
          y1={zeroY}
          x2={width - padRight}
          y2={zeroY}
          className="dashboard-chart-zero"
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          className="dashboard-chart-grid"
        />

        <text x={padLeft - 8} y={padTop + 4} className="dashboard-chart-axis" textAnchor="end">
          {Math.round(maxVal)}
        </text>
        <text x={padLeft - 8} y={zeroY + 4} className="dashboard-chart-axis" textAnchor="end">
          0
        </text>
        <text
          x={padLeft - 8}
          y={padTop + plotH + 4}
          className="dashboard-chart-axis"
          textAnchor="end"
        >
          {Math.round(minVal)}
        </text>

        <path d={areaPath} fill="url(#dashboardNpsGrad)" />
        <polyline
          fill="none"
          stroke="#0f766e"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={linePoints}
        />

        {coords.map((pt) => (
          <g key={pt.key}>
            <circle cx={pt.x} cy={pt.y} r="4.5" className="dashboard-chart-dot" />
            <text
              x={pt.x}
              y={pt.y - 10}
              textAnchor="middle"
              className="dashboard-chart-value"
            >
              {formatNps(pt.nps)}
            </text>
            <text
              x={pt.x}
              y={height - 10}
              textAnchor="middle"
              className="dashboard-chart-label"
            >
              {pt.shortLabel}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

/**
 * Authenticated landing dashboard inside the admin shell.
 * Aligned with Prototype #dashboard using live backend scopes/forms and wave state.
 */
export function DashboardPage() {
  const { currentUser } = useAuth()
  const { isCoeAdmin, userCoeId } = usePermissions()
  const [groups, setGroups] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadDashboard() {
      setIsLoading(true)
      setErrorMessage('')
      try {
        const result = await fetchSurveyFormScopes()
        if (!isMounted) return
        setGroups(Array.isArray(result?.groups) ? result.groups : [])
      } catch (err) {
        if (!isMounted) return
        setErrorMessage(err?.message || 'Unable to load dashboard data from server.')
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }

    loadDashboard()
    return () => {
      isMounted = false
    }
  }, [])

  const visibleGroups = useMemo(() => {
    if (isCoeAdmin && userCoeId) {
      return groups.filter((group) => String(group.coeId) === String(userCoeId))
    }
    return groups
  }, [groups, isCoeAdmin, userCoeId])

  const allScopes = useMemo(
    () => visibleGroups.flatMap((group) => group.scopes || []),
    [visibleGroups],
  )

  const totalLabs = useMemo(
    () => visibleGroups.reduce((sum, group) => sum + (group.totalLabs || 0), 0),
    [visibleGroups],
  )

  const allWaveRows = useMemo(() => {
    const rows = []
    for (const scope of allScopes) {
      const form = scope.form
      if (!form?.id) continue
      const waves = listFormWaves(form.id)
      for (const wave of waves) {
        const nps = computeWaveNps(wave)
        const responsesCount = getWaveResponseCount(wave)
        rows.push({
          wave,
          form,
          scope,
          nps,
          responsesCount,
          totalLearners: wave.totalLearners ?? scope.learnerCount ?? 0,
        })
      }
    }
    return rows
  }, [allScopes])

  const openWaves = useMemo(
    () =>
      allWaveRows.filter((row) => {
        const status = String(row.wave.status || '').toUpperCase()
        return status === 'ACTIVE' || status === 'OPEN'
      }),
    [allWaveRows],
  )

  const openResponsesTotal = useMemo(
    () => openWaves.reduce((sum, row) => sum + row.responsesCount, 0),
    [openWaves],
  )

  const latestScoredWave = useMemo(() => {
    const scored = allWaveRows
      .filter((row) => row.nps !== null)
      .sort((a, b) => {
        const timeA = new Date(a.wave.releasedAt || a.wave.createdAt || 0).getTime()
        const timeB = new Date(b.wave.releasedAt || b.wave.createdAt || 0).getTime()
        return timeB - timeA
      })
    return scored[0] || null
  }, [allWaveRows])

  const awaitingAssignmentCount = useMemo(
    () =>
      allScopes.filter(
        (scope) =>
          scope.form &&
          String(scope.form.status || '').toUpperCase() !== 'RETIRED' &&
          (scope.form.assignedLabCount ?? 0) === 0,
      ).length,
    [allScopes],
  )

  const chartPoints = useMemo(() => {
    return allWaveRows
      .filter((row) => row.nps !== null)
      .sort((a, b) => {
        const timeA = new Date(a.wave.releasedAt || a.wave.createdAt || 0).getTime()
        const timeB = new Date(b.wave.releasedAt || b.wave.createdAt || 0).getTime()
        return timeA - timeB
      })
      .slice(-8)
      .map((row, idx) => ({
        key: `${row.form.id}-${row.wave.id}`,
        nps: row.nps,
        shortLabel: `${row.scope.coeName?.split(' ')[0] || 'CoE'} · W${row.wave.waveNumber || idx + 1}`,
      }))
  }, [allWaveRows])

  const recentActivity = useMemo(() => {
    const events = []
    for (const row of allWaveRows) {
      const { wave, form, scope } = row
      const timestamp = wave.releasedAt || wave.createdAt
      if (timestamp) {
        events.push({
          id: `wave-${wave.id}`,
          timestamp,
          kind: 'Wave',
          text: `${form.name || scope.labType} · ${wave.label || `Wave ${wave.waveNumber || 1}`} (${String(wave.status || 'DRAFT').toLowerCase()})`,
          to: `/survey-forms/${form.id}/waves/${wave.id}`,
        })
      }
      if (Array.isArray(wave.notices)) {
        for (const notice of wave.notices) {
          events.push({
            id: `notice-${wave.id}-${notice.id || notice.sentAt || Math.random()}`,
            timestamp: notice.sentAt || notice.createdAt || timestamp,
            kind: notice.channel || 'Notice',
            text: `${form.name || scope.labType} · ${notice.message || notice.title || 'Notice logged'}`,
            to: `/survey-forms/${form.id}/waves/${wave.id}`,
          })
        }
      }
    }

    for (const scope of allScopes) {
      if (scope.form?.createdAt) {
        events.push({
          id: `form-${scope.form.id}`,
          timestamp: scope.form.createdAt,
          kind: 'Form',
          text: `${scope.form.name} (${scope.coeName} · ${scope.labType} · ${scope.semester})`,
          to: `/survey-forms/${scope.form.id}`,
        })
      }
    }

    return events
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
      .slice(0, 7)
  }, [allWaveRows, allScopes])

  const wavesNeedingAttention = useMemo(
    () =>
      allWaveRows.filter((row) => {
        const status = String(row.wave.status || '').toUpperCase()
        if (status === 'ACTIVE' || status === 'OPEN' || status === 'ON_HOLD' || status === 'DRAFT') {
          return true
        }
        if (status === 'CLOSED' && String(row.wave.reportStatus || '').toUpperCase() === 'DRAFT') {
          return true
        }
        return false
      }),
    [allWaveRows],
  )

  const scopesWithoutForm = useMemo(
    () =>
      allScopes.filter(
        (scope) =>
          !scope.form ||
          (String(scope.form.status || '').toUpperCase() !== 'RETIRED' &&
            (scope.form.assignedLabCount ?? 0) === 0),
      ),
    [allScopes],
  )

  const subtitle = isLoading
    ? 'Loading survey scopes…'
    : isCoeAdmin && visibleGroups[0]
      ? `${visibleGroups[0].coeName} · ${allScopes.length} survey scopes · ${totalLabs} labs. Today is ${formatToday()}.`
      : `All ${visibleGroups.length} CoEs · ${allScopes.length} survey scopes · ${totalLabs} labs. Today is ${formatToday()}.`

  const headerActions = (
    <>
      <Link
        to="/question-banks"
        className="page-action-button page-action-button--secondary"
      >
        Question banks
      </Link>
      <Link
        to="/survey-forms/create"
        className="page-action-button page-action-button--primary"
      >
        Create survey form
      </Link>
    </>
  )

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={subtitle}
        actions={headerActions}
      />

      {errorMessage ? (
        <div className="dashboard-error-banner" role="alert">
          {errorMessage}
        </div>
      ) : null}

      <section className="dashboard-kpi-grid" aria-label="Key metrics">
        <article className="dashboard-kpi-card">
          <span className="dashboard-kpi-label">OPEN WAVES</span>
          <strong className="dashboard-kpi-value">{isLoading ? '—' : openWaves.length}</strong>
          <p className="dashboard-kpi-hint">
            {openWaves.length > 0
              ? `with ${openResponsesTotal} total responses`
              : 'no open waves right now'}
          </p>
        </article>

        <article className="dashboard-kpi-card">
          <span className="dashboard-kpi-label">RESPONSES THIS WEEK</span>
          <strong className="dashboard-kpi-value">{isLoading ? '—' : openResponsesTotal}</strong>
          <p className="dashboard-kpi-hint">
            {openWaves.length > 0
              ? `across ${openWaves.length} open wave${openWaves.length === 1 ? '' : 's'}`
              : 'awaiting wave submissions'}
          </p>
        </article>

        <article className="dashboard-kpi-card">
          <span className="dashboard-kpi-label">LATEST NPS</span>
          <strong
            className={`dashboard-kpi-value dashboard-kpi-value--${getNpsTone(latestScoredWave?.nps)}`}
          >
            {isLoading ? '—' : formatNps(latestScoredWave?.nps)}
          </strong>
          <p className="dashboard-kpi-hint">
            {latestScoredWave
              ? `${latestScoredWave.scope.coeName} · ${latestScoredWave.wave.label || `Wave ${latestScoredWave.wave.waveNumber || 1}`}`
              : 'appears after wave responses arrive'}
          </p>
        </article>

        <article className="dashboard-kpi-card">
          <span className="dashboard-kpi-label">FORMS AWAITING LAB ASSIGNMENT</span>
          <strong className="dashboard-kpi-value">
            {isLoading ? '—' : awaitingAssignmentCount}
          </strong>
          <p className="dashboard-kpi-hint">
            {awaitingAssignmentCount > 0
              ? 'ready for lab selection'
              : 'every form has labs assigned'}
          </p>
        </article>
      </section>

      <section className="dashboard-panels-grid" aria-label="Wave trend and activity">
        <article className="dashboard-panel">
          <div className="dashboard-panel-header">
            <h2 className="dashboard-panel-title">NPS by wave</h2>
          </div>
          <NpsTrendChart points={chartPoints} />
        </article>

        <article className="dashboard-panel">
          <div className="dashboard-panel-header">
            <h2 className="dashboard-panel-title">Recent activity</h2>
          </div>
          {recentActivity.length === 0 ? (
            <div className="dashboard-panel-empty">
              <p>Wave releases, holds, and reminder notices will appear here.</p>
            </div>
          ) : (
            <ul className="dashboard-activity-list">
              {recentActivity.map((item) => (
                <li key={item.id} className="dashboard-activity-item">
                  <div className="dashboard-activity-meta">
                    <span className="dashboard-activity-kind">{item.kind}</span>
                    <span className="dashboard-activity-time">
                      {formatShortDateTime(item.timestamp)}
                    </span>
                  </div>
                  <Link to={item.to} className="dashboard-activity-link">
                    {item.text}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="dashboard-table-card" aria-label="Waves needing attention">
        <div className="dashboard-panel-header">
          <h2 className="dashboard-panel-title">Waves needing attention</h2>
          <Link to="/survey-forms" className="dashboard-text-link">
            All survey forms
          </Link>
        </div>

        {wavesNeedingAttention.length === 0 ? (
          <p className="dashboard-table-empty">No waves currently need attention.</p>
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>SURVEY / SCOPE</th>
                  <th>WAVE</th>
                  <th>STATUS</th>
                  <th>RESPONSES</th>
                  <th>NPS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {wavesNeedingAttention.map((row) => (
                  <tr key={`${row.form.id}-${row.wave.id}`}>
                    <td>
                      <div className="dashboard-cell-primary">{row.form.name}</div>
                      <div className="dashboard-cell-sub">
                        {row.scope.coeName} · {row.scope.labType} · {row.scope.academicYear} ·{' '}
                        {row.scope.semester}
                      </div>
                    </td>
                    <td>{row.wave.label || `Wave ${row.wave.waveNumber || 1}`}</td>
                    <td>{renderWaveStatusBadge(row.wave.status)}</td>
                    <td>
                      {row.responsesCount} / {row.totalLearners}
                    </td>
                    <td>
                      <span className={`dashboard-nps-val dashboard-nps-val--${getNpsTone(row.nps)}`}>
                        {formatNps(row.nps)}
                      </span>
                    </td>
                    <td>
                      <Link
                        to={`/survey-forms/${row.form.id}/waves/${row.wave.id}`}
                        className="dashboard-inline-btn"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dashboard-table-card" aria-label="Scopes without an assigned form">
        <div className="dashboard-panel-header">
          <h2 className="dashboard-panel-title">Scopes without an assigned form</h2>
          <span className="dashboard-cell-sub">
            Signed in as {currentUser?.name || 'Admin'}
          </span>
        </div>

        {scopesWithoutForm.length === 0 ? (
          <p className="dashboard-table-empty">All survey scopes have an assigned form.</p>
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>COE</th>
                  <th>LAB TYPE</th>
                  <th>ACADEMIC YEAR</th>
                  <th>SEMESTER</th>
                  <th>LABS</th>
                  <th>STATUS</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {scopesWithoutForm.map((scope) => {
                  const createParams = new URLSearchParams({
                    coe: String(scope.coeId || ''),
                    labType: String(scope.labTypeId || ''),
                    ay: String(scope.academicYearId || ''),
                    sem: String(scope.semesterId || ''),
                  }).toString()

                  let actionLabel = 'Create form'
                  let actionTo = `/survey-forms/create?${createParams}`
                  let statusLabel = 'No form yet'

                  if (scope.form) {
                    const isDraft = String(scope.form.status || '').toUpperCase() === 'DRAFT'
                    if (isDraft) {
                      actionLabel = 'Open builder'
                      actionTo = `/survey-forms/${scope.form.id}/builder`
                      statusLabel = 'Draft'
                    } else {
                      actionLabel = 'Assign labs'
                      actionTo = `/survey-forms/${scope.form.id}?tab=assignment`
                      statusLabel = 'Awaiting lab assignment'
                    }
                  }

                  return (
                    <tr key={scope.scopeId}>
                      <td className="dashboard-cell-primary">{scope.coeName}</td>
                      <td>{scope.labType}</td>
                      <td>{scope.academicYear}</td>
                      <td>{scope.semester}</td>
                      <td>{scope.labsCount}</td>
                      <td>
                        <span className="dashboard-status-pill dashboard-status-pill--draft">
                          {statusLabel}
                        </span>
                      </td>
                      <td>
                        <Link to={actionTo} className="dashboard-inline-btn">
                          {actionLabel}
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
