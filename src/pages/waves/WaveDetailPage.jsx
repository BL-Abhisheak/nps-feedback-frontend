import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LearnerFormRenderer } from '../../components/forms/LearnerFormRenderer'
import { useAuth } from '../../hooks/useAuth'
import {
  fetchSurveyForm,
  fetchSurveyFormRenderPayload,
  fetchSurveyScopeOptions,
} from '../../services/surveyFormService'
import {
  addWaveNotice,
  extendWaveValidity,
  getWaveById,
  updateWaveStatus,
} from '../../services/waveService'
import '../forms/SurveyFormDetailPage.css'
import '../forms/SurveyFormsPage.css'
import './WaveDetailPage.css'

const WAVE_STATUS_META = {
  DRAFT: { label: 'Draft', tone: 'amber' },
  SCHEDULED: { label: 'Scheduled', tone: 'amber' },
  ACTIVE: { label: 'Open', tone: 'green' },
  ON_HOLD: { label: 'On hold', tone: 'amber' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
}

function nameOf(list, id) {
  return list?.find((item) => item.id === id)?.name ?? ''
}

function formatDate(value) {
  if (!value) return '–'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatDateTime(value) {
  if (!value) return '–'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const dayMonth = d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${dayMonth}, ${hh}:${mm}`
}

export function WaveDetailPage() {
  const { formId, waveId } = useParams()
  const { user } = useAuth()
  const actorName = user?.name || user?.email || 'Admin'

  const [form, setForm] = useState(null)
  const [options, setOptions] = useState(null)
  const [wave, setWave] = useState(() => getWaveById(waveId))
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [labFilter, setLabFilter] = useState('')
  const [copiedLabId, setCopiedLabId] = useState(null)
  const [copiedToken, setCopiedToken] = useState(null)
  const [extendDate, setExtendDate] = useState(() => getWaveById(waveId)?.endDate ?? '')
  const [actionNotice, setActionNotice] = useState('')

  const [isLearnerPreviewOpen, setIsLearnerPreviewOpen] = useState(false)
  const [renderPayload, setRenderPayload] = useState(null)
  const [isRenderLoading, setIsRenderLoading] = useState(false)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    setLoadError('')
    try {
      const [loadedForm, loadedOptions] = await Promise.all([
        fetchSurveyForm(formId),
        fetchSurveyScopeOptions(),
      ])
      setForm(loadedForm)
      setOptions(loadedOptions)
      setWave(getWaveById(waveId))
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load wave details.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [formId, waveId])

  useEffect(() => {
    loadData()
  }, [loadData])

  const openLearnerPreview = async () => {
    setIsLearnerPreviewOpen(true)
    if (renderPayload) return
    setIsRenderLoading(true)
    try {
      const payload = await fetchSurveyFormRenderPayload(formId)
      setRenderPayload(payload)
    } catch {
      // Leave renderPayload null if unavailable.
    } finally {
      setIsRenderLoading(false)
    }
  }

  const waveLabs = useMemo(() => wave?.labs ?? [], [wave])
  const filteredLabs = useMemo(
    () =>
      labFilter
        ? waveLabs.filter((lab) => String(lab.id) === String(labFilter))
        : waveLabs,
    [waveLabs, labFilter],
  )

  if (isLoading) {
    return <p className="survey-state-text">Loading wave...</p>
  }

  if (loadError || !form || !wave) {
    return (
      <section className="create-form-card" role="alert">
        <p className="survey-state-error">
          {loadError || 'This wave was not found.'}
        </p>
        <Link
          to={`/survey-forms/${formId}`}
          className="page-action-button page-action-button--primary"
        >
          Back to survey form
        </Link>
      </section>
    )
  }

  const totalInvited = waveLabs.reduce(
    (sum, lab) => sum + Number(lab.learnerCount ?? 0),
    0,
  )
  const totalResponses = Number(wave.responsesCount ?? 0)
  const responseRate =
    totalInvited > 0 ? Math.round((totalResponses / totalInvited) * 100) : 0
  const labsBelow50 = waveLabs.filter((lab) => {
    const invited = Number(lab.learnerCount ?? 0)
    if (invited === 0) return false
    return Number(lab.respondedCount ?? 0) / invited < 0.5
  }).length

  const statusMeta = WAVE_STATUS_META[wave.status] ?? {
    label: wave.status,
    tone: 'amber',
  }

  const coeSlug = (nameOf(options?.coes, form.coeId) || `coe-${form.coeId}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')

  const linkForLab = (lab) =>
    `${window.location.origin}/f/${coeSlug}/sv-${form.id}-w${wave.no}/${String(lab.code).toLowerCase()}`

  const handleStatusChange = (nextStatus, eventText, feedback) => {
    const updated = updateWaveStatus(wave.id, nextStatus, eventText, actorName)
    if (updated) {
      setWave(updated)
      setActionNotice(feedback)
    }
  }

  const handleRemindAll = () => {
    const updated = addWaveNotice(
      wave.id,
      `Sent reminder to non-responders across ${waveLabs.length} ${waveLabs.length === 1 ? 'lab' : 'labs'}.`,
      actorName,
    )
    if (updated) {
      setWave(updated)
      setActionNotice('Reminder logged for non-responders.')
    }
  }

  const handleRemindLab = (lab) => {
    const updated = addWaveNotice(
      wave.id,
      `Sent reminder to non-responders in ${lab.code}.`,
      actorName,
    )
    if (updated) {
      setWave(updated)
      setActionNotice(`Reminder logged for ${lab.code}.`)
    }
  }

  const handleCopy = async (lab) => {
    const url = linkForLab(lab)
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // Fallback ignored in restricted clipboard contexts.
    }
    setCopiedLabId(lab.id)
    setTimeout(() => setCopiedLabId((prev) => (prev === lab.id ? null : prev)), 1500)
  }

  return (
    <>
      <nav className="create-form-breadcrumb" aria-label="Breadcrumb">
        <Link to="/survey-forms">Survey forms</Link>
        <span aria-hidden="true">/</span>
        <Link to={`/survey-forms/${form.id}`}>{form.name}</Link>
        <span aria-hidden="true">/</span>
        <span>Wave {wave.no}</span>
      </nav>

      <header className="form-detail-header">
        <div>
          <h1 className="form-detail-title">
            {form.name} · Wave {wave.no}
          </h1>
          <p className="wave-detail-sub">
            {formatDate(wave.startDate)} – {formatDate(wave.endDate)} · form v{wave.formVersion} ·{' '}
            {waveLabs.length} {waveLabs.length === 1 ? 'lab' : 'labs'}
          </p>
          <div className="form-detail-chips">
            <span className="form-detail-chip">
              {nameOf(options?.coes, form.coeId) || `CoE #${form.coeId}`}
            </span>
            <span className="form-detail-chip">
              {nameOf(options?.labTypes, form.labTypeId)}
            </span>
            <span className="form-detail-chip">
              AY {nameOf(options?.academicYears, form.academicYearId)}
            </span>
            <span className="form-detail-chip">
              {nameOf(options?.semesters, form.semesterId)}
            </span>
          </div>
        </div>

        <div className="form-detail-header-actions">
          <span className={`survey-status-pill survey-status-pill--${statusMeta.tone}`}>
            <span className="survey-status-dot" aria-hidden="true" />
            {statusMeta.label}
          </span>

          {wave.status === 'DRAFT' || wave.status === 'SCHEDULED' ? (
            <>
              <button
                type="button"
                className="page-action-button page-action-button--primary"
                onClick={() =>
                  handleStatusChange(
                    'ACTIVE',
                    `Released Wave ${wave.no} and emailed ${totalInvited} learners.`,
                    `Wave ${wave.no} is now open.`,
                  )
                }
              >
                {wave.status === 'SCHEDULED' ? 'Launch now' : 'Release and send emails'}
              </button>
              <button
                type="button"
                className="page-action-button wave-btn-danger"
                onClick={() =>
                  handleStatusChange(
                    'CANCELLED',
                    `Cancelled Wave ${wave.no}.`,
                    `Wave ${wave.no} cancelled.`,
                  )
                }
              >
                Cancel wave
              </button>
            </>
          ) : null}

          {wave.status === 'ACTIVE' || wave.status === 'SCHEDULED' || wave.status === 'CLOSED' ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="date"
                className="create-form-control"
                style={{ width: 'auto', padding: '5px 8px', fontSize: '13px' }}
                aria-label="Extend wave expiry date"
                value={extendDate || wave.endDate || ''}
                min={wave.startDate || undefined}
                onChange={(e) => setExtendDate(e.target.value)}
              />
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                disabled={!extendDate || extendDate <= (wave.endDate || '')}
                onClick={() => {
                  const updated = extendWaveValidity(wave.id, extendDate, actorName)
                  if (updated) {
                    setWave(updated)
                    setActionNotice(`Extended Wave ${wave.no} validity to ${formatDate(extendDate)}.`)
                  }
                }}
              >
                Extend validity
              </button>
            </div>
          ) : null}

          {wave.status === 'ACTIVE' ? (
            <>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={handleRemindAll}
              >
                Remind non-responders
              </button>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={() =>
                  handleStatusChange(
                    'ON_HOLD',
                    `Put Wave ${wave.no} on hold.`,
                    `Wave ${wave.no} is now on hold.`,
                  )
                }
              >
                Hold
              </button>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={() =>
                  handleStatusChange(
                    'CLOSED',
                    `Closed Wave ${wave.no}.`,
                    `Wave ${wave.no} closed.`,
                  )
                }
              >
                Close now
              </button>
              <button
                type="button"
                className="page-action-button wave-btn-danger"
                onClick={() =>
                  handleStatusChange(
                    'CANCELLED',
                    `Cancelled Wave ${wave.no}.`,
                    `Wave ${wave.no} cancelled.`,
                  )
                }
              >
                Cancel wave
              </button>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={openLearnerPreview}
              >
                Open learner view
              </button>
            </>
          ) : null}

          {wave.status === 'ON_HOLD' ? (
            <>
              <button
                type="button"
                className="page-action-button page-action-button--primary"
                onClick={() =>
                  handleStatusChange(
                    'ACTIVE',
                    `Resumed Wave ${wave.no}.`,
                    `Wave ${wave.no} resumed.`,
                  )
                }
              >
                Resume
              </button>
              <button
                type="button"
                className="page-action-button wave-btn-danger"
                onClick={() =>
                  handleStatusChange(
                    'CANCELLED',
                    `Cancelled Wave ${wave.no}.`,
                    `Wave ${wave.no} cancelled.`,
                  )
                }
              >
                Cancel wave
              </button>
            </>
          ) : null}
        </div>
      </header>

      {actionNotice ? (
        <div className="create-form-info-banner" role="status" style={{ marginBottom: '14px' }}>
          {actionNotice}
        </div>
      ) : null}

      {wave.status === 'ON_HOLD' ? (
        <div className="create-form-info-banner" role="status" style={{ marginBottom: '14px' }}>
          <strong>On hold.</strong> Links show a “survey paused” page until you resume. Responses already submitted are kept.
        </div>
      ) : null}

      <section className="form-detail-stats" aria-label="Wave summary">
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Responses</span>
          <strong className="form-detail-stat-value">
            {totalResponses}
            <span className="form-detail-stat-total"> / {totalInvited}</span>
          </strong>
          <div className="wave-progress-track">
            <div
              className="wave-progress-fill"
              style={{ width: `${totalInvited > 0 ? (totalResponses / totalInvited) * 100 : 0}%` }}
            />
          </div>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Response rate</span>
          <strong className="form-detail-stat-value">{responseRate}%</strong>
          <span className="form-detail-stat-note">
            {wave.bouncedCount ?? 0} emails bounced
          </span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">NPS so far</span>
          <strong className="form-detail-stat-value">–</strong>
          <span className="form-detail-stat-note">
            {wave.status === 'ACTIVE'
              ? 'provisional, still open'
              : `${totalResponses} answers`}
          </span>
        </div>
        <div className="form-detail-stat">
          <span className="form-detail-stat-label">Labs below 50%</span>
          <strong className="form-detail-stat-value">{labsBelow50}</strong>
          <span className="form-detail-stat-note">of {waveLabs.length} labs</span>
        </div>
      </section>

      <section className="create-form-card" style={{ marginBottom: '16px' }}>
        <div className="form-preview-toolbar">
          <h2 className="create-form-section-title">Responses by lab</h2>
          <span className="form-question-hint">Stored lab-wise in the database</span>
        </div>

        <div className="survey-table-scroll wave-table-scroll--labs">
          <table className="survey-table">
            <thead>
              <tr>
                <th scope="col">LAB</th>
                <th scope="col">MENTOR</th>
                <th scope="col">RESPONSES</th>
                <th scope="col" className="survey-col-numeric">NPS</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {waveLabs.map((lab) => {
                const invited = Number(lab.learnerCount ?? 0)
                const responded = Number(lab.respondedCount ?? 0)
                const pct = invited > 0 ? Math.round((responded / invited) * 100) : 0
                return (
                  <tr key={lab.id}>
                    <td className="survey-cell-strong">{lab.code}</td>
                    <td>{lab.mentorName || '–'}</td>
                    <td>
                      <div className="wave-lab-progress-cell">
                        <div className="wave-progress-track" style={{ width: '110px' }}>
                          <div
                            className="wave-progress-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="form-question-hint">
                          {responded}/{invited}
                        </span>
                      </div>
                    </td>
                    <td className="survey-col-numeric">{lab.nps ?? '–'}</td>
                    <td style={{ textAlign: 'right' }}>
                      {wave.status === 'ACTIVE' && responded < invited ? (
                        <button
                          type="button"
                          className="page-action-button page-action-button--secondary"
                          onClick={() => handleRemindLab(lab)}
                        >
                          Remind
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

      <div className="wave-bottom-grid">
        <section className="create-form-card">
          <div className="form-preview-toolbar">
            <h2 className="create-form-section-title">Learners</h2>
            <select
              className="create-form-control"
              style={{ width: 'auto' }}
              value={labFilter}
              onChange={(e) => setLabFilter(e.target.value)}
              aria-label="Filter learners by lab"
            >
              <option value="">All labs</option>
              {waveLabs.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.code}
                </option>
              ))}
            </select>
          </div>

          {Array.isArray(wave.roster) && wave.roster.length > 0 ? (
            <>
              <div className="survey-table-scroll wave-table-scroll--learners">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">LEARNER</th>
                      <th scope="col">LAB</th>
                      <th scope="col">STATUS</th>
                      <th scope="col" style={{ textAlign: 'right' }}>UNIQUE LINK</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wave.roster
                      .filter((student) => {
                        if (!labFilter) return true
                        const selectedLab = waveLabs.find(
                          (l) => String(l.id) === String(labFilter),
                        )
                        return selectedLab ? student.labCode === selectedLab.code : true
                      })
                      .map((student) => {
                        const studentUrl = `${window.location.origin}/respond?waveId=${wave.id}&token=${student.token}`
                        return (
                          <tr key={student.token}>
                            <td>
                              <div className="survey-cell-strong">{student.name}</div>
                              <div className="form-question-hint">
                                {student.studentId} · {student.email}
                              </div>
                            </td>
                            <td>{student.labCode}</td>
                            <td>{student.status === 'COMPLETED' ? 'Responded' : 'Pending'}</td>
                            <td style={{ textAlign: 'right' }}>
                              <button
                                type="button"
                                className="page-action-button page-action-button--secondary"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(studentUrl)
                                  } catch {
                                    // Clipboard fallback ignored
                                  }
                                  setCopiedToken(student.token)
                                  setTimeout(
                                    () =>
                                      setCopiedToken((prev) =>
                                        prev === student.token ? null : prev,
                                      ),
                                    1500,
                                  )
                                }}
                              >
                                {copiedToken === student.token ? 'Copied' : 'Copy link'}
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
              <p className="form-question-hint" style={{ marginTop: '10px' }}>
                Showing {wave.roster.length} validated student records with passwordless tokenized links.
              </p>
            </>
          ) : (
            <>
              <div className="survey-table-scroll wave-table-scroll--learners">
                <table className="survey-table">
                  <thead>
                    <tr>
                      <th scope="col">LAB</th>
                      <th scope="col" className="survey-col-numeric">LEARNERS INVITED</th>
                      <th scope="col" className="survey-col-numeric">RESPONDED</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLabs.map((lab) => (
                      <tr key={lab.id}>
                        <td className="survey-cell-strong">{lab.code}</td>
                        <td className="survey-col-numeric">{lab.learnerCount}</td>
                        <td className="survey-col-numeric">{lab.respondedCount ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="form-question-hint" style={{ marginTop: '10px' }}>
                Per-learner delivery status will populate here once backend wave tracking endpoints are connected.
              </p>
            </>
          )}
        </section>

        <div className="wave-side-stack">
          <section className="create-form-card">
            <h2 className="create-form-section-title">Links for this wave</h2>
            <p className="form-preview-subtitle" style={{ margin: '4px 0 12px' }}>
              One link per lab. Learners open the link for their lab, and responses are saved under that lab.
            </p>
            <div className="wave-links-list">
              {waveLabs.map((lab) => {
                const url = linkForLab(lab)
                return (
                  <div key={lab.id} className="wave-link-row">
                    <strong className="wave-link-lab">{lab.code}</strong>
                    <code className="wave-link-url" title={url}>
                      {url}
                    </code>
                    <button
                      type="button"
                      className="page-action-button page-action-button--secondary"
                      onClick={() => handleCopy(lab)}
                    >
                      {copiedLabId === lab.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="create-form-card">
            <h2 className="create-form-section-title">Communication log</h2>
            {(wave.notices ?? []).length === 0 ? (
              <p className="survey-state-text">Nothing sent yet.</p>
            ) : (
              <div className="wave-comm-timeline">
                {wave.notices.map((entry) => (
                  <div key={entry.id} className="wave-comm-item">
                    <time className="wave-comm-time">{formatDateTime(entry.at)}</time>
                    <span className="wave-comm-text">
                      <strong>{entry.who}</strong> · {entry.event}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {isLearnerPreviewOpen ? (
        <div
          className="learner-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Learner view"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsLearnerPreviewOpen(false)
            }
          }}
        >
          <div className="learner-preview-modal">
            <div className="learner-preview-topbar">
              <div className="learner-preview-topbar-info">
                <span className="learner-preview-badge">Learner view</span>
                <span className="learner-preview-hint">
                  Wave {wave.no} · Preview mode
                </span>
              </div>
              <button
                type="button"
                className="page-action-button page-action-button--secondary"
                onClick={() => setIsLearnerPreviewOpen(false)}
              >
                Close
              </button>
            </div>
            <div className="learner-preview-body">
              {isRenderLoading ? (
                <p className="survey-state-text">Loading learner form...</p>
              ) : (
                <LearnerFormRenderer
                  payload={renderPayload}
                  labCode={waveLabs[0]?.code ?? ''}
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
