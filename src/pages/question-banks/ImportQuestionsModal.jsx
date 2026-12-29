import { useEffect, useState } from 'react'
import { NavIcon } from '../../components/common/NavIcon'
import { SUPPORTED_QUESTION_TYPES } from '../../services/questionBankService'
import {
  parseAndValidateQuestionCsv,
  SAMPLE_QUESTIONS_CSV,
} from '../../utils/questionCsvParser'

function ImportQuestionsModal({ bank, existingQuestions, onClose, onImport }) {
  const [selectedFileName, setSelectedFileName] = useState('')
  const [fileError, setFileError] = useState('')
  const [parsedResult, setParsedResult] = useState(null)
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState('')
  const [importSummary, setImportSummary] = useState(null)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !importing) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [importing, onClose])

  function handleDownloadSample() {
    const blob = new Blob([SAMPLE_QUESTIONS_CSV], {
      type: 'text/csv;charset=utf-8;',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'question-bank-sample.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0]
    setImportError('')
    setImportSummary(null)

    if (!file) {
      setSelectedFileName('')
      setFileError('')
      setParsedResult(null)
      return
    }

    setSelectedFileName(file.name)

    const isCsvExtension = file.name.toLowerCase().endsWith('.csv')
    if (!isCsvExtension) {
      setFileError('Invalid file type. Please upload a .csv file.')
      setParsedResult(null)
      return
    }

    try {
      const text = await file.text()
      const validationResult = parseAndValidateQuestionCsv(
        text,
        existingQuestions,
      )

      if (validationResult.headerError) {
        setFileError(validationResult.headerError)
        setParsedResult(null)
        return
      }

      setFileError('')
      setParsedResult(validationResult)
    } catch {
      setFileError('Unable to read the selected CSV file.')
      setParsedResult(null)
    }
  }

  async function handleImportClick() {
    if (!parsedResult || parsedResult.validRows.length === 0) {
      return
    }

    try {
      setImporting(true)
      setImportError('')

      const result = await onImport(parsedResult.validRows)

      const skippedInvalid = parsedResult.invalidRows.map((row) => ({
        rowNumber: row.rowNumber,
        code: row.code,
        question: row.question,
        reason: row.reason,
      }))

      const allFailures = [...skippedInvalid, ...(result.failures ?? [])]

      setImportSummary({
        totalRows: parsedResult.rows.length,
        importedCount: result.importedCount,
        failedCount: allFailures.length,
        failures: allFailures,
      })
    } catch (err) {
      setImportError(err.message || 'Failed to import questions.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div
      className="qb-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-questions-modal-title"
    >
      <div className="qb-modal qb-modal--wide">
        <div className="qb-modal-header">
          <h2 id="import-questions-modal-title">Import Questions (CSV)</h2>

          <button
            type="button"
            className="qb-modal-close"
            onClick={onClose}
            disabled={importing}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <p className="qb-modal-subtitle">
          Bulk import questions into <strong>{bank.name}</strong> from a CSV file.
        </p>

        {importSummary ? (
          <div className="qb-import-summary">
            <div className="qb-import-summary-banner" role="status">
              Import completed for <strong>{bank.name}</strong>.
            </div>

            <div className="qb-import-stats">
              <div className="qb-import-stat">
                <span className="qb-import-stat-label">Total Rows</span>
                <strong className="qb-import-stat-value">
                  {importSummary.totalRows}
                </strong>
              </div>
              <div className="qb-import-stat qb-import-stat--success">
                <span className="qb-import-stat-label">Imported</span>
                <strong className="qb-import-stat-value">
                  {importSummary.importedCount}
                </strong>
              </div>
              <div className="qb-import-stat qb-import-stat--danger">
                <span className="qb-import-stat-label">Failed / Skipped</span>
                <strong className="qb-import-stat-value">
                  {importSummary.failedCount}
                </strong>
              </div>
            </div>

            {importSummary.failures.length > 0 ? (
              <div className="qb-import-preview-wrap">
                <table className="qb-import-preview-table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Question</th>
                      <th>Status</th>
                      <th>Error Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importSummary.failures.map((item, idx) => (
                      <tr key={`${item.rowNumber ?? 'row'}-${idx}`}>
                        <td>{item.rowNumber ?? '—'}</td>
                        <td>{item.question || '—'}</td>
                        <td>
                          <span className="qb-status-badge qb-status-badge--invalid">
                            Failed
                          </span>
                        </td>
                        <td className="qb-import-reason">{item.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            <div className="qb-modal-actions">
              <button
                type="button"
                className="qb-btn qb-btn-primary"
                onClick={onClose}
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="qb-import-guide">
              <div className="qb-import-guide-top">
                <div>
                  <strong>Supported CSV format</strong>
                  <p>
                    Required headers: <code>code</code>, <code>question</code>,{' '}
                    <code>type</code>. Add <code>options</code> for choice, scale
                    and grid types, <code>rows</code> for grids, and{' '}
                    <code>minLabel</code>, <code>maxLabel</code>, <code>nps</code>{' '}
                    for linear scales. Separate list items with <code>|</code> or{' '}
                    <code>;</code>.
                  </p>
                  <p>
                    Supported types:{' '}
                    <span>{SUPPORTED_QUESTION_TYPES.join(', ')}</span>
                  </p>
                </div>

                <button
                  type="button"
                  className="qb-btn qb-btn-secondary qb-btn-sm"
                  onClick={handleDownloadSample}
                >
                  <NavIcon name="download" />
                  <span>Sample CSV</span>
                </button>
              </div>
            </div>

            <div className="qb-form-group">
              <label htmlFor="csvFileInput">Upload CSV File</label>
              <div className="qb-file-dropzone">
                <input
                  id="csvFileInput"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  disabled={importing}
                />
                {selectedFileName ? (
                  <span className="qb-file-name">
                    Selected: <strong>{selectedFileName}</strong>
                  </span>
                ) : (
                  <span className="qb-file-hint">
                    Choose a .csv file to validate and preview rows before import.
                  </span>
                )}
              </div>
            </div>

            {fileError ? (
              <p className="qb-error-message" role="alert">
                {fileError}
              </p>
            ) : null}

            {parsedResult ? (
              <div className="qb-import-preview-section">
                <div className="qb-import-stats">
                  <div className="qb-import-stat">
                    <span className="qb-import-stat-label">Total Rows</span>
                    <strong className="qb-import-stat-value">
                      {parsedResult.rows.length}
                    </strong>
                  </div>
                  <div className="qb-import-stat qb-import-stat--success">
                    <span className="qb-import-stat-label">Valid Rows</span>
                    <strong className="qb-import-stat-value">
                      {parsedResult.validRows.length}
                    </strong>
                  </div>
                  <div className="qb-import-stat qb-import-stat--danger">
                    <span className="qb-import-stat-label">Invalid Rows</span>
                    <strong className="qb-import-stat-value">
                      {parsedResult.invalidRows.length}
                    </strong>
                  </div>
                </div>

                <div className="qb-import-preview-wrap">
                  <table className="qb-import-preview-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Question</th>
                        <th>Validation Status</th>
                        <th>Error Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsedResult.rows.map((row) => (
                        <tr
                          key={row.rowNumber}
                          className={
                            row.isValid ? '' : 'qb-import-row--invalid'
                          }
                        >
                          <td>{row.rowNumber}</td>
                          <td>
                            <div className="qb-import-q-cell">
                              <span>{row.question || '—'}</span>
                              {row.code || row.type ? (
                                <small>
                                  {[row.code, row.type]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </small>
                              ) : null}
                            </div>
                          </td>
                          <td>
                            <span
                              className={`qb-status-badge ${
                                row.isValid
                                  ? 'qb-status-badge--valid'
                                  : 'qb-status-badge--invalid'
                              }`}
                            >
                              {row.isValid ? 'Valid' : 'Invalid'}
                            </span>
                          </td>
                          <td className="qb-import-reason">
                            {row.isValid ? 'Ready to import' : row.reason}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {importError ? (
              <p className="qb-error-message" role="alert">
                {importError}
              </p>
            ) : null}

            <div className="qb-modal-actions">
              <button
                type="button"
                className="qb-btn qb-btn-secondary"
                onClick={onClose}
                disabled={importing}
              >
                Cancel
              </button>

              <button
                type="button"
                className="qb-btn qb-btn-primary"
                onClick={handleImportClick}
                disabled={
                  importing ||
                  !parsedResult ||
                  parsedResult.validRows.length === 0
                }
              >
                {importing
                  ? 'Importing...'
                  : parsedResult
                    ? `Import ${parsedResult.validRows.length} Valid Question${
                        parsedResult.validRows.length === 1 ? '' : 's'
                      }`
                    : 'Import'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default ImportQuestionsModal