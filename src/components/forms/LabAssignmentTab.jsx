import { useEffect, useMemo, useRef, useState } from 'react'
import { replaceFormAssignments } from '../../services/surveyFormService'
import { usePermissions } from '../../hooks/usePermissions'
import './LabAssignmentTab.css'

function formatAssignedAt(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function LabAssignmentTab({
  form,
  scopeLabel,
  labs,
  assignments,
  loading,
  error,
  onRetry,
  onPublishForm,
  isPublishing = false,
  onAssignmentsSaved,
}) {
  const { canAssignForms } = usePermissions()
  const formId = form?.id ?? form?.formId
  const isActiveForm = form?.status === 'ACTIVE'
  const canEdit = canAssignForms && isActiveForm

  const [selectedLabIds, setSelectedLabIds] = useState([])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveSuccess, setSaveSuccess] = useState('')
  const selectAllRef = useRef(null)

  const assignmentsByLabId = useMemo(() => {
    const map = new Map()
    for (const item of assignments || []) {
      if (item?.labId !== null && item?.labId !== undefined) {
        map.set(Number(item.labId), item)
      }
    }
    return map
  }, [assignments])

  const savedLabIds = useMemo(
    () => Array.from(assignmentsByLabId.keys()).sort((a, b) => a - b),
    [assignmentsByLabId],
  )

  useEffect(() => {
    setSelectedLabIds(savedLabIds)
    setSaveError('')
    setSaveSuccess('')
  }, [savedLabIds])

  const selectedSet = useMemo(() => new Set(selectedLabIds), [selectedLabIds])

  const scopeLabIds = useMemo(
    () => (labs || []).map((lab) => Number(lab.labId ?? lab.id)),
    [labs],
  )

  const allSelected =
    scopeLabIds.length > 0 && scopeLabIds.every((id) => selectedSet.has(id))
  const someSelected =
    scopeLabIds.some((id) => selectedSet.has(id)) && !allSelected

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected
    }
  }, [someSelected])

  const hasChanges = useMemo(() => {
    if (selectedLabIds.length !== savedLabIds.length) return true
    const sortedSelected = [...selectedLabIds].sort((a, b) => a - b)
    return sortedSelected.some((id, idx) => id !== savedLabIds[idx])
  }, [selectedLabIds, savedLabIds])

  const totalLearnersSelected = useMemo(() => {
    return (labs || []).reduce((sum, lab) => {
      const id = Number(lab.labId ?? lab.id)
      return selectedSet.has(id) ? sum + Number(lab.learnerCount ?? 0) : sum
    }, 0)
  }, [labs, selectedSet])

  const handleToggleAll = () => {
    if (!canEdit) return
    setSaveError('')
    setSaveSuccess('')
    if (allSelected) {
      setSelectedLabIds([])
    } else {
      setSelectedLabIds(scopeLabIds)
    }
  }

  const handleToggleLab = (labId) => {
    if (!canEdit) return
    const numericId = Number(labId)
    setSaveError('')
    setSaveSuccess('')
    setSelectedLabIds((prev) =>
      prev.includes(numericId)
        ? prev.filter((id) => id !== numericId)
        : [...prev, numericId],
    )
  }

  const handleReset = () => {
    setSelectedLabIds(savedLabIds)
    setSaveError('')
    setSaveSuccess('')
  }

  const handleSave = async () => {
    if (!canEdit || !formId) return
    setSaving(true)
    setSaveError('')
    setSaveSuccess('')
    try {
      const updated = await replaceFormAssignments(formId, selectedLabIds)
      if (onAssignmentsSaved) {
        onAssignmentsSaved(updated)
      }
      setSaveSuccess(
        updated.length === 0
          ? 'All lab assignments cleared.'
          : `Assigned ${updated.length} ${updated.length === 1 ? 'lab' : 'labs'} to this form.`,
      )
    } catch (err) {
      setSaveError(err.message || 'Unable to save lab assignments.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="lab-assign-panel">
        <p className="survey-state-text">Loading lab assignments...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="lab-assign-panel">
        <div className="form-preview-error" role="alert">
          <p className="survey-state-error">{error}</p>
          {onRetry ? (
            <button
              type="button"
              className="page-action-button page-action-button--secondary"
              onClick={onRetry}
            >
              Retry
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="lab-assign-panel">
      <div className="lab-assign-header">
        <div>
          <h3 className="lab-assign-title">Assign to labs</h3>
          <p className="lab-assign-subtitle">
            {scopeLabel
              ? `Labs filtered to ${scopeLabel}.`
              : 'Labs filtered to this survey form scope.'}
          </p>
        </div>

        <div className="lab-assign-summary-pills">
          <span className="lab-assign-stat-pill">
            {savedLabIds.length} of {labs.length}{' '}
            {labs.length === 1 ? 'lab' : 'labs'} assigned
          </span>
          <span className="lab-assign-stat-pill">
            {totalLearnersSelected} learners selected
          </span>
        </div>
      </div>

      {!canAssignForms ? (
        <div className="lab-assign-notice lab-assign-notice--info" role="status">
          View-only mode: CoE Admins can view assigned labs, while only a Super Admin can modify lab assignments.
        </div>
      ) : !isActiveForm ? (
        <div className="lab-assign-notice lab-assign-notice--warn" role="status">
          <span>
            Only <strong>ACTIVE</strong> survey forms can be assigned to labs. This form is currently{' '}
            <strong>{form?.status || 'UNKNOWN'}</strong>.
          </span>
          {form?.status === 'DRAFT' && onPublishForm ? (
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              style={{ marginLeft: '12px' }}
              onClick={onPublishForm}
              disabled={isPublishing}
            >
              {isPublishing ? 'Publishing...' : 'Publish form'}
            </button>
          ) : null}
        </div>
      ) : null}

      {saveError ? (
        <div className="lab-assign-notice lab-assign-notice--error" role="alert">
          {saveError}
        </div>
      ) : null}

      {saveSuccess ? (
        <div className="lab-assign-notice lab-assign-notice--success" role="status">
          {saveSuccess}
        </div>
      ) : null}

      {labs.length === 0 ? (
        <p className="survey-state-text">
          No labs found in this scope yet.
        </p>
      ) : (
        <>
          <div className="lab-assign-toolbar">
            <label
              className={`lab-assign-select-all ${!canEdit ? 'is-disabled' : ''}`}
            >
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allSelected}
                disabled={!canEdit || saving}
                onChange={handleToggleAll}
              />
              <span>
                {allSelected ? 'Deselect all' : 'Select all'} ({labs.length})
              </span>
            </label>

            {canAssignForms ? (
              <div className="lab-assign-actions">
                {hasChanges ? (
                  <button
                    type="button"
                    className="page-action-button page-action-button--secondary"
                    disabled={saving || !canEdit}
                    onClick={handleReset}
                  >
                    Reset
                  </button>
                ) : null}
                <button
                  type="button"
                  className="page-action-button page-action-button--primary"
                  disabled={!canEdit || !hasChanges || saving}
                  onClick={handleSave}
                >
                  {saving ? 'Saving...' : 'Save assignments'}
                </button>
              </div>
            ) : null}
          </div>

          <div className="lab-assign-list" role="group" aria-label="Labs in scope">
            {labs.map((lab) => {
              const labId = Number(lab.labId ?? lab.id)
              const isChecked = selectedSet.has(labId)
              const savedAssignment = assignmentsByLabId.get(labId)
              const isSavedAssigned = Boolean(savedAssignment)

              return (
                <label
                  key={labId}
                  className={`lab-assign-row ${isChecked ? 'is-checked' : ''} ${
                    !canEdit ? 'is-disabled' : ''
                  }`}
                >
                  <div className="lab-assign-row-main">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!canEdit || saving}
                      onChange={() => handleToggleLab(labId)}
                    />
                    <div className="lab-assign-row-info">
                      <span className="lab-assign-code">{lab.code}</span>
                      <span className="lab-assign-meta">
                        {lab.learnerCount}{' '}
                        {lab.learnerCount === 1 ? 'learner' : 'learners'}
                        {savedAssignment?.assignedByName
                          ? ` • Assigned by ${savedAssignment.assignedByName}${
                              savedAssignment.assignedAt
                                ? ` on ${formatAssignedAt(savedAssignment.assignedAt)}`
                                : ''
                            }`
                          : ''}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`lab-assign-badge ${
                      isSavedAssigned
                        ? 'lab-assign-badge--assigned'
                        : 'lab-assign-badge--unassigned'
                    }`}
                  >
                    {isSavedAssigned ? 'Assigned' : 'Not assigned'}
                  </span>
                </label>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
