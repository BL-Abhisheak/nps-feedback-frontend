
import { useEffect, useState } from 'react'
import './QuestionBanksPage.css'

import { questionBankService } from '../../services/questionBankService'

import AddQuestionModal from './AddQuestionModal'
import NewBankModal from './NewBankModal'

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

  const [showAddQuestionModal, setShowAddQuestionModal] =
    useState(false)

  const [showNewBankModal, setShowNewBankModal] =
    useState(false)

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
          : bank
      )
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

    setBanks((previousBanks) => [
      ...previousBanks,
      newBank,
    ])

    // Automatically select the new bank
    setSelectedBank(newBank)

    // Clear the questions table
    setQuestions([])

    // Close modal
    setShowNewBankModal(false)

    setError('')
  }

  if (loadingBanks) {
    return (
      <main className="question-banks-page">
        <p>Loading question banks...</p>
      </main>
    )
  }

  return (
    <main className="question-banks-page">

      {/* Page Header */}
      <header className="question-banks-header">
        <div>
          <h1>Question banks</h1>

          <p>
            Admins keep a common bank per semester.
            Survey forms pick their questions from a bank,
            and each form question stays mapped to its bank question.
          </p>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={() => {
            setError('')
            setShowNewBankModal(true)
          }}
        >
          + New bank
        </button>
      </header>

      {/* Main Content */}
      <section className="question-banks-content">

        {/* Bank List */}
        <div className="bank-list">

          {banks.length === 0 ? (
            <p>No question banks available.</p>
          ) : (
            banks.map((bank) => (
              <button
                key={bank.id}
                type="button"
                className={`bank-card ${
                  selectedBank?.id === bank.id ? 'selected' : ''
                }`}
                onClick={() => {
                  setError('')
                  setSelectedBank(bank)
                }}
              >
                <strong>{bank.name}</strong>

                <span>
                  {bank.semester} · {bank.questionCount} questions
                  · used by {bank.surveyCount} surveys
                </span>
              </button>
            ))
          )}

        </div>

        {/* Questions Panel */}
        <section className="questions-panel">

          <div className="questions-panel-header">
            <h2>
              {selectedBank?.name ?? 'Select a question bank'}
            </h2>

            <button
              className="primary-button"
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

          {/* Error Message */}
          {error && (
            <p className="error-message">{error}</p>
          )}

          {/* Questions Table */}
          {loadingQuestions ? (
            <p className="loading-message">
              Loading questions...
            </p>
          ) : (
            <div className="questions-table-wrapper">

              <table className="questions-table">

                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Question</th>
                    <th>Type</th>
                    <th>Options / Scale</th>
                    <th>In Forms</th>
                  </tr>
                </thead>

                <tbody>
                  {questions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="empty-message">
                        No questions available in this bank.
                      </td>
                    </tr>
                  ) : (
                    questions.map((question) => (
                      <tr key={question.id}>

                        <td className="question-code">
                          {question.code}
                        </td>

                        <td className="question-text">
                          {question.question}
                        </td>

                        <td>
                          <span className="question-type">
                            {question.type}
                          </span>
                        </td>

                        <td className="question-options">
                          {formatQuestionOptions(question)}
                        </td>

                        <td className="forms-count">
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

      {/* Add Question Modal */}
      {showAddQuestionModal && selectedBank && (
        <AddQuestionModal
          bank={selectedBank}
          onClose={() => setShowAddQuestionModal(false)}
          onSubmit={handleAddQuestion}
        />
      )}

      {/* New Bank Modal */}
      {showNewBankModal && (
        <NewBankModal
          onClose={() => setShowNewBankModal(false)}
          onSubmit={handleCreateBank}
        />
      )}

    </main>
  )
}

export default QuestionBanksPage
