import { useCallback, useEffect, useState } from 'react'
import {
  assignLabsToForm,
  fetchFormAssignments,
  fetchUnassignedLabs,
  unassignLabFromForm,
} from '../../../services/surveyFormService'

function formatDate(value) {
  if (!value) return '–'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '–' : date.toLocaleDateString()
}

/**
 * Lab assignment tab. Only a Super Admin can change assignments, and only
 * on an ACTIVE form (POST/DELETE /forms/{id}/assignments).
 */
export function LabAssignmentTab({ form, canAssign, onChanged }) {
  const [assigned, setAssigned] = useState([])
  const [unassigned, setUnassigned] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const canChange = canAssign && form.status === 'ACTIVE'

  const load = useCallback(async () => {
    setIsLoading(true)
    setError('')
    try {
      const [assignedLabs, freeLabs] = await Promise.all([
        fetchFormAssignments(form.id),
        fetchUnassignedLabs({
          coeId: form.coeId,
          labTypeId: form.labTypeId,
          academicYearId: form.academicYearId,
          semesterId: form.semesterId,
        }),
      ])
      setAssigned(assignedLabs)
      setUnassigned(freeLabs)
      setSelectedIds([])
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'Unable to load labs.',
      )
    } finally {
      setIsLoading(false)
    }
  }, [form.id, form.coeId, form.labTypeId, form.academicYearId, form.semesterId])

  useEffect(() => {
    load()
  }, [load])

  const toggle = (labId) =>
    setSelectedIds((prev) =>
      prev.includes(labId) ? prev.filter((id) => id !== labId) : [...prev, labId],
    )

  const handleAssign = async () => {
    setIsSaving(true)
    setError('')
    setMessage('')
    try {
      await assignLabsToForm(form.id, selectedIds)
      setMessage(`Assigned to ${selectedIds.length} lab(s).`)
      await load()
      onChanged()
    } catch (assignError) {
      setError(
        assignError instanceof Error ? assignError.message : 'Failed to assign labs.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleUnassign = async (lab) => {
    setIsSaving(true)
    setError('')
    setMessage('')
    try {
      await unassignLabFromForm(form.id, lab.labId)
      setMessage(`Removed ${lab.labCode}.`)
      await load()
      onChanged()
    } catch (unassignError) {
      setError(
        unassignError instanceof Error
          ? unassignError.message
          : 'Failed to remove the lab.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="survey-state-text">Loading labs...</p>
  }

  return (
    <div>
      {!canAssign ? (
        <div className="form-detail-missing" role="note">
          Only a Super Admin can assign labs. You can view the assigned labs.
        </div>
      ) : form.status !== 'ACTIVE' ? (
        <div className="form-detail-missing" role="note">
          Mark the form ready (publish it) before assigning labs.
        </div>
      ) : null}

      <h3 className="form-detail-subtitle">Assigned labs ({assigned.length})</h3>
      {assigned.length === 0 ? (
        <p className="survey-state-text">No labs assigned yet.</p>
      ) : (
        <div className="survey-table-scroll">
          <table className="survey-table">
            <thead>
              <tr>
                <th scope="col">LAB</th>
                <th scope="col" className="survey-col-numeric">LEARNERS</th>
                <th scope="col">ASSIGNED BY</th>
                <th scope="col">DATE</th>
                {canChange ? <th scope="col" /> : null}
              </tr>
            </thead>
            <tbody>
              {assigned.map((lab) => (
                <tr key={lab.labId}>
                  <td className="survey-cell-strong">{lab.labCode}</td>
                  <td className="survey-col-numeric">{lab.learnerCount}</td>
                  <td>{lab.assignedByName || '–'}</td>
                  <td>{formatDate(lab.assignedAt)}</td>
                  {canChange ? (
                    <td>
                      <button
                        type="button"
                        className="form-question-button form-question-button--danger"
                        onClick={() => handleUnassign(lab)}
                        disabled={isSaving}
                      >
                        Unassign
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 className="form-detail-subtitle">
        Labs without an active form ({unassigned.length})
      </h3>
      {unassigned.length === 0 ? (
        <p className="survey-state-text">
          Every lab in this scope already has an active form.
        </p>
      ) : (
        <>
          {canChange ? (
            <div className="form-detail-actions form-lab-toolbar">
              <button
                type="button"
                className="form-question-button"
                onClick={() => setSelectedIds(unassigned.map((lab) => lab.id))}
              >
                All labs
              </button>
              <button
                type="button"
                className="form-question-button"
                onClick={() => setSelectedIds([])}
              >
                Clear
              </button>
              <span className="form-question-hint">
                {selectedIds.length} of {unassigned.length} labs selected
              </span>
            </div>
          ) : null}
          <ul className="form-lab-list">
            {unassigned.map((lab) => (
              <li key={lab.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(lab.id)}
                    onChange={() => toggle(lab.id)}
                    disabled={!canChange || isSaving}
                  />{' '}
                  {lab.code}{' '}
                  <small className="form-question-hint">
                    {lab.learnerCount} learners
                  </small>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      {error ? (
        <p className="create-form-submit-error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="form-question-saved" role="status">
          {message}
        </p>
      ) : null}

      {canChange && unassigned.length > 0 ? (
        <div className="form-detail-actions">
          <button
            type="button"
            className="page-action-button page-action-button--primary"
            onClick={handleAssign}
            disabled={isSaving || selectedIds.length === 0}
          >
            {isSaving ? 'Saving...' : `Assign to ${selectedIds.length} labs`}
          </button>
        </div>
      ) : null}
    </div>
  )
}
