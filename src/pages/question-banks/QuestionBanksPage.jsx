import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/common/PageHeader'
import { questionBankService } from '../../services/questionBankService'
import AddQuestionModal from './AddQuestionModal'
import NewBankModal from './NewBankModal'
import './QuestionBanksPage.css'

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
  const [banks, setBanks] = useState([])
  const [selectedBank, setSelectedBank] = useState(null)
  const [questions, setQuestions] = useState([])

  const [loadingBanks, setLoadingBanks] = useState(true)
  const [loadingQuestions, setLoadingQuestions] = useState(false)

  const [error, setError] = useState('')

  const [showAddQuestionModal, setShowAddQuestionModal] = useState(false)
  const [showNewBankModal, setShowNewBankModal] = useState(false)

  // Load question banks when the page opens
  useEffect(() => {
    let isMounted = true

    async function loadBanks() {
      try {
        setLoadingBanks(true)
        setError('')

        const bankData = await questionBankService.getBanks()

        if (isMounted) {
          setBanks(bankData)

          if (bankData.length > 0) {
            setSelectedBank(bankData[0])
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

    loadBanks()

    return () => {
      isMounted = false
    }
  }, [])

  // Load questions whenever selected bank changes
  useEffect(() => {
    if (!selectedBank) {
      setQuestions([])
      return
    }

    let isMounted = true

    async function loadQuestions() {
      try {
        setLoadingQuestions(true)
        setError('')

        const questionData =
          await questionBankService.getQuestionsByBank(selectedBank.id)

        if (isMounted) {
          setQuestions(questionData)
        }
      } catch (err) {
        console.error(err)

        if (isMounted) {
          setQuestions([])
          setError('Failed to load questions for this bank.')
        }
      } finally {
        if (isMounted) {
          setLoadingQuestions(false)
        }
      }
    }

    loadQuestions()

    return () => {
      isMounted = false
    }
  }, [selectedBank])

  // Add question to selected bank
  async function handleAddQuestion(questionData) {
    await questionBankService.addQuestion(questionData)

    const updatedQuestions =
      await questionBankService.getQuestionsByBank(selectedBank.id)

    setQuestions(updatedQuestions)

    setBanks((previousBanks) =>
      previousBanks.map((bank) =>
        bank.id === selectedBank.id
          ? {
              ...bank,
              questionCount: updatedQuestions.length,
            }
          : bank,
      ),
    )

    setSelectedBank((previousBank) => ({
      ...previousBank,
      questionCount: updatedQuestions.length,
    }))

    setShowAddQuestionModal(false)
    setError('')
  }

  // Create a new question bank
  async function handleCreateBank(bankData) {
    const newBank = await questionBankService.createBank(bankData)

    setBanks((previousBanks) => [...previousBanks, newBank])
    setSelectedBank(newBank)
    setQuestions([])
    setShowNewBankModal(false)
    setError('')
  }

  const pageHeaderActions = (
    <button
      className="page-action-button page-action-button--secondary"
      type="button"
      onClick={() => {
        setError('')
        setShowNewBankModal(true)
      }}
    >
      + New bank
    </button>
  )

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
              banks.map((bank) => (
                <button
                  key={bank.id}
                  type="button"
                  className={`qb-bank-card ${
                    selectedBank?.id === bank.id ? 'qb-bank-card--selected' : ''
                  }`}
                  onClick={() => {
                    setError('')
                    setSelectedBank(bank)
                  }}
                >
                  <strong>{bank.name}</strong>
                  <span>
                    {bank.semester} · {bank.questionCount} questions · used by{' '}
                    {bank.surveyCount} surveys
                  </span>
                </button>
              ))
            )}
          </div>

          <section className="qb-questions-panel">
            <div className="qb-questions-panel-header">
              <h2>{selectedBank?.name ?? 'Select a question bank'}</h2>

              <button
                className="qb-btn qb-btn-primary"
                type="button"
                disabled={!selectedBank || loadingQuestions}
                onClick={() => {
                  setError('')
                  setShowAddQuestionModal(true)
                }}
              >
                + Add question
              </button>
            </div>

            {error ? (
              <p className="qb-error-message" role="alert">
                {error}
              </p>
            ) : null}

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
                    </tr>
                  </thead>

                  <tbody>
                    {questions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="qb-empty-message">
                          No questions available in this bank.
                        </td>
                      </tr>
                    ) : (
                      questions.map((question) => (
                        <tr key={question.id}>
                          <td className="qb-question-code">{question.code}</td>
                          <td className="qb-question-text">{question.question}</td>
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

      {showAddQuestionModal && selectedBank ? (
        <AddQuestionModal
          bank={selectedBank}
          onClose={() => setShowAddQuestionModal(false)}
          onSubmit={handleAddQuestion}
        />
      ) : null}

      {showNewBankModal ? (
        <NewBankModal
          onClose={() => setShowNewBankModal(false)}
          onSubmit={handleCreateBank}
        />
      ) : null}
    </div>
  )
}

export default QuestionBanksPage
