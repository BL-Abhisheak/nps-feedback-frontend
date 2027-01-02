import { useEffect, useMemo, useRef, useState } from 'react'
import { replaceFormAssignments } from '../../services/surveyFormService'
import { usePermissions } from '../../hooks/usePermissions'
import './LabAssignmentTab.css'

function formatAssignedAt(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  const dayMonth = date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${dayMonth}, ${hh}:${mm}`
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

  const labGroups = useMemo(() => {
    const counts = new Map()
    for (const lab of labs || []) {
      const match = String(lab.code || '').match(/^([A-Za-z]+\d+)P\d+$/i)
      if (match) {
        const prefix = match[1].toUpperCase()
        counts.set(prefix, (counts.get(prefix) || 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count > 1)
      .map(([prefix]) => prefix)
  }, [labs])

  const lastAssignmentMeta = useMemo(() => {
    let latest = null
    for (const item of assignments || []) {
      if (!latest || (item?.assignedAt && item.assignedAt > (latest.assignedAt || ''))) {
        latest = item
      }
    }
    return latest
  }, [assignments])

  const handleSelectAll = () => {
    if (!canEdit) return
    setSaveError('')
    setSaveSuccess('')
    setSelectedLabIds(scopeLabIds)
  }

  const handleSelectGroup = (groupPrefix) => {
    if (!canEdit) return
    setSaveError('')
    setSaveSuccess('')
    const groupIds = (labs || [])
      .filter((lab) => {
        const match = String(lab.code || '').match(/^([A-Za-z]+\d+)P\d+$/i)
        return match && match[1].toUpperCase() === groupPrefix
      })
      .map((lab) => Number(lab.labId ?? lab.id))
    setSelectedLabIds((prev) => Array.from(new Set([...prev, ...groupIds])))
  }

  const handleClear = () => {
    if (!canEdit) return
    setSaveError('')
    setSaveSuccess('')
    setSelectedLabIds([])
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
        <h3 className="lab-assign-title">Assign this form to labs</h3>

        <span className="lab-assign-count-label">
          {selectedLabIds.length} of {labs.length}{' '}
          {labs.length === 1 ? 'lab' : 'labs'} selected
        </span>
      </div>

      {!canAssignForms ? (
        <div className="lab-assign-notice lab-assign-notice--info" role="status">
          Only a Survey Admin can change lab assignment. This shows which labs take the form.
        </div>
      ) : !isActiveForm ? (
        <div className="lab-assign-notice lab-assign-notice--warn" role="status">
          <span>
            The form is still {form?.status === 'DRAFT' ? 'a draft' : form?.status || 'locked'}. Mark it ready in the form builder, then assign labs.
          </span>
          {form?.status === 'DRAFT' && onPublishForm ? (
            <button
              type="button"
              className="page-action-button page-action-button--primary"
              style={{ marginLeft: '12px' }}
              onClick={onPublishForm}
              disabled={isPublishing}
            >
              {isPublishing ? 'Marking ready...' : 'Mark ready for wave 1'}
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
          {canEdit ? (
            <div className="lab-assign-quick-bar">
              <button
                type="button"
                className="page-action-button page-action-button--secondary lab-assign-sm-btn"
                disabled={saving}
                onClick={handleSelectAll}
              >
                All labs
              </button>
              {labGroups.length > 1
                ? labGroups.map((group) => (
                    <button
                      key={group}
                      type="button"
                      className="page-action-button page-action-button--secondary lab-assign-sm-btn"
                      disabled={saving}
                      onClick={() => handleSelectGroup(group)}
                    >
                      All {group} labs
                    </button>
                  ))
                : null}
              <button
                type="button"
                className="page-action-button page-action-button--secondary lab-assign-sm-btn"
                disabled={saving}
                onClick={handleClear}
              >
                Clear
              </button>
            </div>
          ) : null}

          <div className="lab-assign-grid" role="group" aria-label="Labs in scope">
            {labs.map((lab) => {
              const labId = Number(lab.labId ?? lab.id)
              const isChecked = selectedSet.has(labId)

              return (
                <label
                  key={labId}
                  className={`lab-assign-check-item ${isChecked ? 'is-checked' : ''} ${
                    !canEdit ? 'is-disabled' : ''
                  }`}
                  title={`${lab.learnerCount ?? 0} learners`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    disabled={!canEdit || saving}
                    onChange={() => handleToggleLab(labId)}
                  />
                  <span className="lab-assign-code">{lab.code}</span>
                </label>
              )
            })}
          </div>

          {lastAssignmentMeta?.assignedAt ? (
            <p className="lab-assign-meta-note">
              Last assigned{lastAssignmentMeta.assignedByName ? ` by ${lastAssignmentMeta.assignedByName}` : ''} on{' '}
              {formatAssignedAt(lastAssignmentMeta.assignedAt)}. Waves already released keep their own lab list.
            </p>
          ) : null}

          {canEdit ? (
            <div className="lab-assign-footer">
              <button
                type="button"
                className="page-action-button page-action-button--primary"
                disabled={
                  !canEdit ||
                  !hasChanges ||
                  saving ||
                  (savedLabIds.length === 0 && selectedLabIds.length === 0)
                }
                onClick={handleSave}
              >
                {saving
                  ? 'Saving...'
                  : `Assign to ${selectedLabIds.length} ${selectedLabIds.length === 1 ? 'lab' : 'labs'}`}
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
