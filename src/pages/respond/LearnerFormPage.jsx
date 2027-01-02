import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LearnerFormRenderer } from '../../components/forms/LearnerFormRenderer'
import { usePermissions } from '../../hooks/usePermissions'
import {
  fetchSurveyFormRenderPayload,
  fetchSurveyFormScopes,
} from '../../services/surveyFormService'
import { listFormWaves, submitWaveResponse } from '../../services/waveService'
import './LearnerFormPage.css'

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

/**
 * Learner response simulator / preview page aligned with Prototype #respond.
 * Uses GET /forms/{id}/render and submits responses into waveService.
 */
export function LearnerFormPage() {
  const { isCoeAdmin, userCoeId } = usePermissions()
  const [groups, setGroups] = useState([])
  const [selectedWaveId, setSelectedWaveId] = useState('')
  const [selectedLabId, setSelectedLabId] = useState('')
  const [renderPayload, setRenderPayload] = useState(null)
  const [submittedLabCode, setSubmittedLabCode] = useState('')
  const [waveRevision, setWaveRevision] = useState(0)

  const [isLoading, setIsLoading] = useState(true)
  const [isFormLoading, setIsFormLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    setIsLoading(true)
    fetchSurveyFormScopes()
      .then((res) => {
        if (!isMounted) return
        setGroups(Array.isArray(res?.groups) ? res.groups : [])
      })
      .catch((err) => {
        if (!isMounted) return
        setErrorMessage(err?.message || 'Unable to load survey waves.')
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

  const releasedWaves = useMemo(() => {
    const list = []
    for (const group of visibleGroups) {
      for (const scope of group.scopes || []) {
        if (!scope.form?.id) continue
        const formWaves = listFormWaves(scope.form.id).filter(
          (w) => String(w.status || '').toUpperCase() !== 'DRAFT',
        )
        for (const wave of formWaves) {
          list.push({ wave, form: scope.form, scope })
        }
      }
    }
    return list
  }, [visibleGroups, waveRevision])

  const activeEntry = useMemo(() => {
    if (releasedWaves.length === 0) return null
    return (
      releasedWaves.find((item) => String(item.wave.id) === String(selectedWaveId)) ||
      releasedWaves[0]
    )
  }, [releasedWaves, selectedWaveId])

  const waveLabs = activeEntry?.wave?.labs || []
  const activeLab = useMemo(() => {
    if (waveLabs.length === 0) return null
    return (
      waveLabs.find((lab) => String(lab.id) === String(selectedLabId)) || waveLabs[0]
    )
  }, [waveLabs, selectedLabId])

  useEffect(() => {
    if (!activeEntry?.form?.id) {
      setRenderPayload(null)
      return
    }
    let isMounted = true
    setIsFormLoading(true)
    fetchSurveyFormRenderPayload(activeEntry.form.id)
      .then((payload) => {
        if (!isMounted) return
        setRenderPayload(payload)
      })
      .catch(() => {
        if (!isMounted) return
        setRenderPayload(null)
      })
      .finally(() => {
        if (isMounted) setIsFormLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [activeEntry?.form?.id])

  const handleSubmit = (answers) => {
    if (!activeEntry || !activeLab) return
    const questions = Array.isArray(renderPayload?.questions)
      ? renderPayload.questions
      : []
    const npsQuestion =
      questions.find((q) => q.nps) ||
      questions.find((q) => q.type === 'LINEAR_SCALE')

    let npsScore = null
    if (npsQuestion) {
      const key = npsQuestion.formQuestionId ?? npsQuestion.questionId ?? npsQuestion.code
      const raw = answers?.[key]
      if (raw !== undefined && raw !== null && raw !== '') {
        const parsed = Number(raw)
        if (!Number.isNaN(parsed)) {
          npsScore = parsed
        }
      }
    }

    submitWaveResponse(activeEntry.wave.id, {
      labId: activeLab.id,
      npsScore,
      answers,
    })
    setSubmittedLabCode(activeLab.code)
    setWaveRevision((v) => v + 1)
  }

  if (isLoading) {
    return (
      <section className="respond-empty-card" aria-busy="true">
        <p>Loading released waves…</p>
      </section>
    )
  }

  if (errorMessage) {
    return (
      <section className="respond-empty-card" role="alert">
        <p>{errorMessage}</p>
      </section>
    )
  }

  if (!activeEntry) {
    return (
      <section className="respond-empty-card">
        <p>
          No released waves in your CoE yet. Release a wave from{' '}
          <Link to="/survey-forms">Survey forms</Link> to preview the learner form.
        </p>
      </section>
    )
  }

  const waveStatus = String(activeEntry.wave.status || '').toUpperCase()
  const statusMessages = {
    ON_HOLD: {
      title: 'This survey is paused',
      body: 'Your mentor will tell you when it reopens. Your link will keep working.',
    },
    CLOSED: {
      title: 'This survey has closed',
      body: `Responses were accepted until ${formatShortDate(activeEntry.wave.endDate)}.`,
    },
    CANCELLED: {
      title: 'This survey was cancelled',
      body: 'No response is needed.',
    },
  }

  return (
    <div className="respond-page">
      <div className="respond-bar">
        <span className="respond-bar-note">
          The page a learner opens from their email link.
        </span>
        <div className="respond-bar-controls">
          <select
            aria-label="Select released wave"
            value={activeEntry.wave.id}
            onChange={(e) => {
              setSelectedWaveId(e.target.value)
              setSelectedLabId('')
              setSubmittedLabCode('')
            }}
          >
            {releasedWaves.map((item) => (
              <option key={item.wave.id} value={item.wave.id}>
                {item.form.name} · W{item.wave.no || item.wave.waveNumber || 1} ·{' '}
                {String(item.wave.status || '').toLowerCase()}
              </option>
            ))}
          </select>

          {waveStatus === 'ACTIVE' && waveLabs.length > 0 ? (
            <select
              aria-label="Select lab"
              value={activeLab?.id ?? ''}
              onChange={(e) => {
                setSelectedLabId(e.target.value)
                setSubmittedLabCode('')
              }}
            >
              {waveLabs.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.code} ({lab.respondedCount ?? 0}/{lab.learnerCount ?? 0})
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {submittedLabCode ? (
        <div className="respond-status-card">
          <h1>Thanks for your feedback</h1>
          <p>
            Your response to Wave {activeEntry.wave.no || activeEntry.wave.waveNumber || 1} is
            saved under lab <strong>{submittedLabCode}</strong>. It now counts in the
            wave&apos;s report.
          </p>
          <div className="respond-status-actions">
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              onClick={() => setSubmittedLabCode('')}
            >
              Answer as another learner
            </button>
            <Link
              to="/reports"
              className="page-action-button page-action-button--secondary"
            >
              See the live report
            </Link>
          </div>
        </div>
      ) : waveStatus !== 'ACTIVE' ? (
        <div className="respond-status-card">
          <h1>{statusMessages[waveStatus]?.title || 'Survey unavailable'}</h1>
          <p>{statusMessages[waveStatus]?.body || 'This wave is not accepting responses.'}</p>
        </div>
      ) : isFormLoading ? (
        <div className="respond-status-card" aria-busy="true">
          <p>Loading learner form…</p>
        </div>
      ) : !renderPayload ? (
        <div className="respond-status-card">
          <h1>Form render unavailable</h1>
          <p>Ensure this survey form has mapped questions before previewing.</p>
        </div>
      ) : (
        <div className="respond-form-wrap">
          <LearnerFormRenderer
            payload={renderPayload}
            waveLabel={`Wave ${activeEntry.wave.no || activeEntry.wave.waveNumber || 1}`}
            labCode={activeLab?.code || ''}
            onSubmit={handleSubmit}
          />
        </div>
      )}
    </div>
  )
}
