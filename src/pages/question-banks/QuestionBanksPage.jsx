import { useCallback, useEffect, useMemo, useState } from 'react'
import { NavIcon } from '../../components/common/NavIcon'
import { PageHeader } from '../../components/common/PageHeader'
import { useAuth } from '../../hooks/useAuth'
import {
  questionBankService,
  SUPPORTED_QUESTION_TYPES,
} from '../../services/questionBankService'
import AddQuestionModal from './AddQuestionModal'
import ConfirmDialog from './ConfirmDialog'
import ImportQuestionsModal from './ImportQuestionsModal'
import NewBankModal from './NewBankModal'
import './QuestionBanksPage.css'
import { usePermissions } from '../../hooks/usePermissions'

const LOCKED_TOOLTIP =
  'This question is currently used in one or more feedback forms and cannot be modified.'

function formatQuestionOptions(question) {
  const options = question.options ?? []

  if (question.type === 'Email' || options.length === 0) {
    return '—'
  }

  if (question.type === 'Linear scale') {
    return `${options[0]}–${options[options.length - 1]} scale`
  }

  if (question.type === 'Multiple-choice grid') {
    return `${question.rowCount ?? 0} rows × ${options.join(' / ')}`
  }

  return options.join(', ')
}

function QuestionBanksPage() {
  const {isCoeAdmin } = usePermissions()
  const { currentUser } = useAuth()
  const [banks, setBanks] = useState([])
  const [selectedBankId, setSelectedBankId] = useState(null)

  const [activeQuestions, setActiveQuestions] = useState([])
  const [archivedQuestions, setArchivedQuestions] = useState([])
  const [viewMode, setViewMode] = useState('active') // 'active' | 'archived'

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('')

  const [loadingBanks, setLoadingBanks] = useState(true)
  const [loadingQuestions, setLoadingQuestions] = useState(false)

  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const [bankModalState, setBankModalState] = useState({
    open: false,
    bank: null,
  })
  const [questionModalState, setQuestionModalState] = useState({
    open: false,
    question: null,
  })
  const [showImportModal, setShowImportModal] = useState(false)
  const [confirmState, setConfirmState] = useState({
    open: false,
    action: null, // 'archive' | 'restore' | 'delete'
    question: null,
    loading: false,
    error: '',
  })

  const selectedBank = useMemo(
    () => banks.find((bank) => bank.id === selectedBankId) ?? null,
    [banks, selectedBankId],
  )

  const refreshBanks = useCallback(async (preferredBankId = null) => {
    const bankData = await questionBankService.getBanks()
    setBanks(bankData)

    setSelectedBankId((currentId) => {
      const targetId = preferredBankId ?? currentId
      if (targetId && bankData.some((b) => b.id === targetId)) {
        return targetId
      }
      return bankData[0]?.id ?? null
    })
  }, [])

  const loadBankQuestions = useCallback(async (bankId) => {
    if (!bankId) {
      setActiveQuestions([])
      setArchivedQuestions([])
      return
    }

    setLoadingQuestions(true)
    setError('')

    try {
      const [activeData, archivedData] = await Promise.all([
        questionBankService.getQuestionsByBank(bankId, { archived: false }),
        questionBankService.getQuestionsByBank(bankId, { archived: true }),
      ])
      setActiveQuestions(activeData)
      setArchivedQuestions(archivedData)
    } catch (err) {
      console.error(err)
      setActiveQuestions([])
      setArchivedQuestions([])
      setError('Failed to load questions for this bank.')
    } finally {
      setLoadingQuestions(false)
    }
  }, [])

  // Initial load of question banks
  useEffect(() => {
    let isMounted = true

    async function initBanks() {
      try {
        setLoadingBanks(true)
        setError('')

        const bankData = await questionBankService.getBanks()
        if (isMounted) {
          setBanks(bankData)
          if (bankData.length > 0) {
            setSelectedBankId(bankData[0].id)
          }
        }
      } catch (err) {
        console.error(err)
        if (isMounted) {
          setError('Failed to load question banks.')
        }
      } finally {
        if (isMounted) {
          setLoadingBanks(false)
        }
      }
    }

    initBanks()

    return () => {
      isMounted = false
    }
  }, [])

  // Load active + archived questions when selected bank changes
  useEffect(() => {
    if (!selectedBankId) {
      setActiveQuestions([])
      setArchivedQuestions([])
      return
    }

    loadBankQuestions(selectedBankId)
  }, [selectedBankId, loadBankQuestions])

  const currentTabQuestions =
    viewMode === 'archived' ? archivedQuestions : activeQuestions

  const filteredQuestions = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase()

    return currentTabQuestions.filter((question) => {
      const matchesType =
        !selectedTypeFilter || question.type === selectedTypeFilter
      const matchesSearch =
        !normalizedSearch ||
        question.question.toLowerCase().includes(normalizedSearch)
      return matchesType && matchesSearch
    })
  }, [currentTabQuestions, searchQuery, selectedTypeFilter])

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedTypeFilter !== ''

  async function handleBankSubmit(bankData) {
    if (bankModalState.bank) {
      const updated = await questionBankService.updateBank(
        bankModalState.bank.id,
        bankData,
      )
      await refreshBanks(updated.id)
      setStatusMessage(`Updated question bank "${updated.name}".`)
    } else {
      const created = await questionBankService.createBank({
        ...bankData,
        coeId: currentUser?.role === 'COE_ADMIN' ? currentUser.coeId : null,
      })
      await refreshBanks(created.id)
      setViewMode('active')
      setStatusMessage(`Created question bank "${created.name}".`)
    }

    setBankModalState({ open: false, bank: null })
    setError('')
  }

  async function handleQuestionSubmit(questionData) {
    if (questionModalState.question) {
      const updated = await questionBankService.updateQuestion(
        questionModalState.question.id,
        questionData,
      )
      setStatusMessage(`Updated question "${updated.code}".`)
    } else {
      const created = await questionBankService.addQuestion(questionData)
      setStatusMessage(`Added question "${created.code}".`)
    }

    await Promise.all([
      loadBankQuestions(selectedBank.id),
      refreshBanks(selectedBank.id),
    ])
    setQuestionModalState({ open: false, question: null })
    setError('')
  }

  async function handleBulkImport(validRows) {
    const result = await questionBankService.bulkImportQuestions(
      selectedBank.id,
      validRows,
    )
    await Promise.all([
      loadBankQuestions(selectedBank.id),
      refreshBanks(selectedBank.id),
    ])
    if (result.importedCount > 0) {
      setStatusMessage(
        `Imported ${result.importedCount} question${
          result.importedCount === 1 ? '' : 's'
        } into "${selectedBank.name}".`,
      )
    }
    return result
  }

  function openConfirmDialog(action, question) {
    setConfirmState({
      open: true,
      action,
      question,
      loading: false,
      error: '',
    })
  }

  function closeConfirmDialog() {
    setConfirmState({
      open: false,
      action: null,
      question: null,
      loading: false,
      error: '',
    })
  }

  async function handleConfirmAction() {
    const { action, question } = confirmState
    if (!question || !action) {
      return
    }

    setConfirmState((prev) => ({ ...prev, loading: true, error: '' }))

    try {
      if (action === 'archive') {
        await questionBankService.archiveQuestion(question.id)
        setStatusMessage(`Archived question "${question.code}".`)
      } else if (action === 'restore') {
        await questionBankService.restoreQuestion(question.id)
        setStatusMessage(`Restored question "${question.code}" to active bank.`)
      } else if (action === 'delete') {
        await questionBankService.deleteQuestion(question.id)
        setStatusMessage(`Deleted question "${question.code}".`)
      }

      await Promise.all([
        loadBankQuestions(selectedBank.id),
        refreshBanks(selectedBank.id),
      ])
      closeConfirmDialog()
    } catch (err) {
      setConfirmState((prev) => ({
        ...prev,
        loading: false,
        error: err.message || 'Operation failed.',
      }))
    }
  }

  function clearFilters() {
    setSearchQuery('')
    setSelectedTypeFilter('')
  }

  const pageHeaderActions = (
    <button
      className="page-action-button page-action-button--secondary"
      type="button"
      onClick={() => {
        setError('')
        setStatusMessage('')
        setBankModalState({ open: true, bank: null })
      }}
    >
      + New bank
    </button>
  )

  const confirmDialogConfig = useMemo(() => {
    if (!confirmState.open || !confirmState.question) {
      return null
    }

    const code = confirmState.question.code
    if (confirmState.action === 'archive') {
      return {
        title: 'Archive Question',
        message: `Archive "${code}"? Archived questions are hidden from the active question bank listing and cannot be added to new forms, while existing forms remain intact. You can restore it anytime from the Archived tab.`,
        confirmLabel: 'Archive Question',
        confirmTone: 'primary',
      }
    }

    if (confirmState.action === 'restore') {
      return {
        title: 'Restore Question',
        message: `Restore "${code}" back to the active question bank listing?`,
        confirmLabel: 'Restore Question',
        confirmTone: 'primary',
      }
    }

    return {
      title: 'Delete Question',
      message: `Permanently delete unused question "${code}"? This action cannot be undone.`,
      confirmLabel: 'Delete Permanently',
      confirmTone: 'danger',
    }
  }, [confirmState])

  return (
    <div className="question-banks-page">
      <PageHeader
        title="Question banks"
        subtitle="Admins keep a common bank per semester. Survey forms pick their questions from a bank, and each form question stays mapped to its bank question."
        actions={pageHeaderActions}
      />

      {loadingBanks ? (
        <section className="qb-state-card" aria-busy="true">
          <p className="qb-loading-message">Loading question banks...</p>
        </section>
      ) : (
        <section className="qb-content">
          <div className="qb-bank-list" role="list" aria-label="Question banks">
            {banks.length === 0 ? (
              <div className="qb-state-card">
                <p className="qb-loading-message">No question banks available.</p>
              </div>
            ) : (
              banks.map((bank) => {
                const isSelected = selectedBank?.id === bank.id
                return (
                  <div
                    key={bank.id}
                    role="listitem"
                    className={`qb-bank-card ${
                      isSelected ? 'qb-bank-card--selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="qb-bank-card-select"
                      onClick={() => {
                        setError('')
                        setStatusMessage('')
                        setSelectedBankId(bank.id)
                      }}
                    >
                      <strong>{bank.name}</strong>
                      <span>
                        {bank.semester} · {bank.questionCount} active
                        {bank.archivedCount > 0
                          ? ` · ${bank.archivedCount} archived`
                          : ''}{' '}
                        · {bank.surveyCount} surveys
                      </span>
                    </button>

                    <button
                      type="button"
                      className="qb-icon-btn"
                      title={`Edit ${bank.name}`}
                      aria-label={`Edit ${bank.name}`}
                      onClick={() => {
                        setError('')
                        setStatusMessage('')
                        setBankModalState({ open: true, bank })
                      }}
                    >
                      <NavIcon name="edit" />
                    </button>
                  </div>
                )
              })
            )}
          </div>

          <section className="qb-questions-panel">
            <div className="qb-questions-panel-header">
              <div className="qb-panel-title-wrap">
                <h2>{selectedBank?.name ?? 'Select a question bank'}</h2>
                {selectedBank ? (
                  <span className="qb-panel-semester-badge">
                    {selectedBank.semester}
                  </span>
                ) : null}
              </div>

              <div className="qb-panel-actions">
                <button
                  className="qb-btn qb-btn-secondary"
                  type="button"
                  disabled={
                    !selectedBank ||
                    loadingQuestions ||
                    (isCoeAdmin && !selectedBank.coeId)
                  }
                  title={
                    isCoeAdmin && selectedBank && !selectedBank.coeId
                      ? 'Shared question banks are read-only for CoE Admins'
                      : undefined
                  }
                  onClick={() => {
                    setError('')
                    setStatusMessage('')
                    setShowImportModal(true)
                  }}
                >
                  <NavIcon name="upload" />
                  <span>Import Questions</span>
                </button>

                <button
                  className="qb-btn qb-btn-primary"
                  type="button"
                  disabled={
                    !selectedBank ||
                    loadingQuestions ||
                    (isCoeAdmin && !selectedBank.coeId)
                  }
                  title={
                    isCoeAdmin && selectedBank && !selectedBank.coeId
                      ? 'Shared question banks are read-only for CoE Admins'
                      : undefined
                  }
                  onClick={() => {
                    setError('')
                    setStatusMessage('')
                    setQuestionModalState({ open: true, question: null })
                  }}
                >
                  + Add question
                </button>
              </div>
            </div>

            {statusMessage ? (
              <div className="qb-status-banner" role="status">
                <span>{statusMessage}</span>
                <button
                  type="button"
                  className="qb-status-dismiss"
                  onClick={() => setStatusMessage('')}
                  aria-label="Dismiss notice"
                >
                  ×
                </button>
              </div>
            ) : null}

            {error ? (
              <p className="qb-error-message" role="alert">
                {error}
              </p>
            ) : null}

            <div className="qb-toolbar">
              <div
                className="qb-view-tabs"
                role="tablist"
                aria-label="Question status filter"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'active'}
                  className={`qb-view-tab ${
                    viewMode === 'active' ? 'qb-view-tab--active' : ''
                  }`}
                  onClick={() => setViewMode('active')}
                >
                  Active ({activeQuestions.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'archived'}
                  className={`qb-view-tab ${
                    viewMode === 'archived' ? 'qb-view-tab--active' : ''
                  }`}
                  onClick={() => setViewMode('archived')}
                >
                  Archived ({archivedQuestions.length})
                </button>
              </div>

              <div className="qb-filter-controls">
                <div className="qb-search-wrap">
                  <NavIcon name="search" className="qb-search-icon" />
                  <input
                    type="search"
                    className="qb-search-input"
                    placeholder="Search questions..."
                    aria-label="Search questions by text"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      className="qb-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      title="Clear search"
                    >
                      ×
                    </button>
                  ) : null}
                </div>

                <select
                  className="qb-type-select"
                  aria-label="Filter by question type"
                  value={selectedTypeFilter}
                  onChange={(event) => setSelectedTypeFilter(event.target.value)}
                >
                  <option value="">All Types</option>
                  {SUPPORTED_QUESTION_TYPES.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingQuestions ? (
              <p className="qb-loading-message">Loading questions...</p>
            ) : (
              <div className="qb-table-wrapper">
                <table className="qb-table">
                  <thead>
                    <tr>
                      <th scope="col">Code</th>
                      <th scope="col">Question</th>
                      <th scope="col">Type</th>
                      <th scope="col">Options / Scale</th>
                      <th scope="col" className="qb-col-numeric">
                        In Forms
                      </th>
                      <th scope="col" className="qb-col-actions">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {currentTabQuestions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="qb-empty-message">
                          {viewMode === 'archived'
                            ? 'No archived questions in this bank.'
                            : 'No active questions available in this bank.'}
                        </td>
                      </tr>
                    ) : filteredQuestions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="qb-empty-message">
                          <div className="qb-empty-filtered">
                            <span>
                              No questions match the current search or type
                              filter.
                            </span>
                            {hasActiveFilters ? (
                              <button
                                type="button"
                                className="qb-btn qb-btn-secondary qb-btn-sm"
                                onClick={clearFilters}
                              >
                                Clear filters
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredQuestions.map((question) => (
                        <tr
                          key={question.id}
                          className={
                            question.isLocked ? 'qb-row--locked' : undefined
                          }
                        >
                          <td className="qb-question-code">
                            <div className="qb-code-cell">
                              <span>{question.code}</span>
                              {question.isLocked ? (
                                <span
                                  className="qb-lock-badge"
                                  title={LOCKED_TOOLTIP}
                                  aria-label={LOCKED_TOOLTIP}
                                >
                                  <NavIcon name="lock" />
                                  <span>Locked</span>
                                </span>
                              ) : null}
                            </div>
                          </td>

                          <td className="qb-question-text">
                            {question.question}
                          </td>

                          <td>
                            <span className="qb-question-type">
                              {question.type}
                            </span>
                          </td>

                          <td className="qb-question-options">
                            {formatQuestionOptions(question)}
                          </td>

                          <td className="qb-col-numeric qb-forms-count">
                            {question.inForms}
                          </td>

                          <td className="qb-col-actions">
                            <div className="qb-row-actions">
                              {viewMode === 'archived' ? (
                                <>
                                  <button
                                    type="button"
                                    className="qb-icon-btn"
                                    title="View question details"
                                    aria-label={`View ${question.code}`}
                                    onClick={() =>
                                      setQuestionModalState({
                                        open: true,
                                        question: {
                                          ...question,
                                          isLocked: true,
                                        },
                                      })
                                    }
                                  >
                                    <NavIcon name="eye" />
                                  </button>

                                  <button
                                    type="button"
                                    className="qb-btn qb-btn-secondary qb-btn-sm"
                                    title="Restore question to active bank"
                                    onClick={() =>
                                      openConfirmDialog('restore', question)
                                    }
                                  >
                                    <NavIcon name="restore" />
                                    <span>Restore</span>
                                  </button>
                                </>
                              ) : question.isLocked ? (
                                <>
                                  <button
                                    type="button"
                                    className="qb-icon-btn"
                                    title="View locked question details"
                                    aria-label={`View ${question.code}`}
                                    onClick={() =>
                                      setQuestionModalState({
                                        open: true,
                                        question,
                                      })
                                    }
                                  >
                                    <NavIcon name="eye" />
                                  </button>

                                  <button
                                    type="button"
                                    className="qb-icon-btn qb-icon-btn--disabled"
                                    disabled
                                    title={LOCKED_TOOLTIP}
                                    aria-label={`Edit disabled: ${LOCKED_TOOLTIP}`}
                                  >
                                    <NavIcon name="edit" />
                                  </button>

                                  <button
                                    type="button"
                                    className="qb-icon-btn qb-icon-btn--archive"
                                    title="Archive question"
                                    aria-label={`Archive ${question.code}`}
                                    onClick={() =>
                                      openConfirmDialog('archive', question)
                                    }
                                  >
                                    <NavIcon name="archive" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="qb-icon-btn"
                                    title="Edit question"
                                    aria-label={`Edit ${question.code}`}
                                    onClick={() => {
                                      setError('')
                                      setQuestionModalState({
                                        open: true,
                                        question,
                                      })
                                    }}
                                  >
                                    <NavIcon name="edit" />
                                  </button>

                                  <button
                                    type="button"
                                    className="qb-icon-btn qb-icon-btn--danger"
                                    title="Delete unused question"
                                    aria-label={`Delete ${question.code}`}
                                    onClick={() =>
                                      openConfirmDialog('delete', question)
                                    }
                                  >
                                    <NavIcon name="trash" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </section>
      )}

      {questionModalState.open && selectedBank ? (
        <AddQuestionModal
          bank={selectedBank}
          question={questionModalState.question}
          onClose={() =>
            setQuestionModalState({ open: false, question: null })
          }
          onSubmit={handleQuestionSubmit}
        />
      ) : null}

      {bankModalState.open ? (
        <NewBankModal
          bank={bankModalState.bank}
          onClose={() => setBankModalState({ open: false, bank: null })}
          onSubmit={handleBankSubmit}
        />
      ) : null}

      {showImportModal && selectedBank ? (
        <ImportQuestionsModal
          bank={selectedBank}
          existingQuestions={[...activeQuestions, ...archivedQuestions]}
          onClose={() => setShowImportModal(false)}
          onImport={handleBulkImport}
        />
      ) : null}

      {confirmDialogConfig ? (
        <ConfirmDialog
          title={confirmDialogConfig.title}
          message={confirmDialogConfig.message}
          confirmLabel={confirmDialogConfig.confirmLabel}
          confirmTone={confirmDialogConfig.confirmTone}
          loading={confirmState.loading}
          error={confirmState.error}
          onConfirm={handleConfirmAction}
          onCancel={closeConfirmDialog}
        />
      ) : null}
    </div>
  )
}

export default QuestionBanksPage