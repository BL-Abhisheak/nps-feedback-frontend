export const SUPPORTED_QUESTION_TYPES = [
  'Email',
  'Paragraph',
  'Linear scale',
  'Multiple choice',
  'Dropdown',
  'Multiple-choice grid',
]

export const OPTION_REQUIRED_TYPES = new Set([
  'Linear scale',
  'Multiple choice',
  'Dropdown',
  'Multiple-choice grid',
])

const banks = [
  {
    id: 3,
    name: 'Semester 3 common bank',
    semester: 'Sem 3',
  },
  {
    id: 5,
    name: 'Semester 5 common bank',
    semester: 'Sem 5',
  },
]

let questions = [
  {
    id: 1,
    bankId: 3,
    code: 'Q_EMAIL',
    question: 'Email',
    type: 'Email',
    options: [],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 2,
    bankId: 3,
    code: 'Q_RECOMMEND',
    question:
      'How likely are you to recommend the STEP session to a fellow student?',
    type: 'Linear scale',
    options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 3,
    bankId: 3,
    code: 'Q_LIKED',
    question: 'What did you like most about the STEP session?',
    type: 'Paragraph',
    options: [],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 4,
    bankId: 3,
    code: 'Q_IMPROVE',
    question: 'What could be better in the STEP session?',
    type: 'Paragraph',
    options: [],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 5,
    bankId: 3,
    code: 'Q_COVERAGE',
    question: 'Session coverage checklist',
    type: 'Multiple-choice grid',
    options: ['Yes', 'No'],
    rowCount: 7,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 6,
    bankId: 3,
    code: 'Q_PACE',
    question: "How was the pace of this week's sessions?",
    type: 'Multiple choice',
    options: ['Too slow', 'Just right', 'Too fast'],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 7,
    bankId: 3,
    code: 'Q_MENTOR',
    question: "How clearly did your mentor explain this week's concepts?",
    type: 'Linear scale',
    options: ['1', '2', '3', '4', '5'],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 8,
    bankId: 3,
    code: 'Q_INFRA',
    question: 'How did the lab systems work this week?',
    type: 'Dropdown',
    options: ['Worked well', 'Minor issues', 'Major issues'],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 9,
    bankId: 5,
    code: 'Q_EMAIL',
    question: 'Email',
    type: 'Email',
    options: [],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 10,
    bankId: 5,
    code: 'Q_RECOMMEND',
    question:
      'How likely are you to recommend the training to a fellow student?',
    type: 'Linear scale',
    options: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
  {
    id: 11,
    bankId: 5,
    code: 'Q_FEEDBACK',
    question: 'Any additional comments about the semester 5 sessions?',
    type: 'Paragraph',
    options: [],
    rowCount: 0,
    isArchived: false,
    archivedAt: null,
  },
]

// Forms referencing bank questions (drives inForms & lock state)
const forms = [
  {
    id: 1,
    bankId: 3,
    name: 'CodingClub Sem 3 Wave 1',
    questionIds: [1, 2, 3, 4, 5, 6, 7],
    createdAt: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 2,
    bankId: 3,
    name: 'Fellowship Sem 3 Wave 1',
    questionIds: [1, 2, 3, 4, 6],
    createdAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 3,
    bankId: 5,
    name: 'Upskilling Sem 5 Wave 1',
    questionIds: [9, 10],
    createdAt: '2026-02-10T10:00:00.000Z',
  },
]

function getQuestionUsageCount(question) {
  return forms.filter(
    (form) =>
      form.bankId === question.bankId && form.questionIds.includes(question.id),
  ).length
}

function enrichQuestion(question) {
  const inForms = getQuestionUsageCount(question)
  return {
    ...question,
    options: [...(question.options ?? [])],
    inForms,
    isLocked: inForms > 0,
  }
}

function enrichBank(bank) {
  const bankQuestions = questions.filter((q) => q.bankId === bank.id)
  return {
    ...bank,
    questionCount: bankQuestions.filter((q) => !q.isArchived).length,
    archivedCount: bankQuestions.filter((q) => Boolean(q.isArchived)).length,
    surveyCount: forms.filter((form) => form.bankId === bank.id).length,
  }
}

function normalizeAndValidateSemester(rawSemester) {
  const semesterMatch = rawSemester?.trim().match(/^Sem\s+(\d+)$/i)
  if (!semesterMatch) {
    throw new Error('Please select a valid semester.')
  }

  const semesterNumber = Number(semesterMatch[1])
  if (semesterNumber < 1 || semesterNumber > 8) {
    throw new Error('Semester must be between 1 and 8.')
  }

  return `Sem ${semesterNumber}`
}

function validateQuestionPayload(bankId, questionData, excludeQuestionId = null) {
  const normalizedCode = questionData.code?.trim().toUpperCase()
  const normalizedQuestion = questionData.question?.trim()
  const type = questionData.type?.trim()

  if (!normalizedCode || !normalizedQuestion) {
    throw new Error('Question code and question are required.')
  }

  if (!SUPPORTED_QUESTION_TYPES.includes(type)) {
    throw new Error(`Unsupported question type: ${type || 'empty'}.`)
  }

  const parsedOptions = OPTION_REQUIRED_TYPES.has(type)
    ? (questionData.options ?? []).map((opt) => String(opt).trim()).filter(Boolean)
    : []

  if (OPTION_REQUIRED_TYPES.has(type) && parsedOptions.length === 0) {
    throw new Error('Please enter at least one option.')
  }

  const rowCount =
    type === 'Multiple-choice grid' ? Number(questionData.rowCount ?? 0) : 0

  if (type === 'Multiple-choice grid' && (!Number.isInteger(rowCount) || rowCount < 1)) {
    throw new Error('Grid must have at least one row.')
  }

  const duplicateCode = questions.some(
    (q) =>
      q.bankId === bankId &&
      q.id !== excludeQuestionId &&
      q.code.toUpperCase() === normalizedCode,
  )

  if (duplicateCode) {
    throw new Error(
      'A question with this code already exists in the selected bank.',
    )
  }

  return {
    code: normalizedCode,
    question: normalizedQuestion,
    type,
    options: parsedOptions,
    rowCount,
  }
}

export const questionBankService = {
  async getBanks() {
    return banks.map(enrichBank)
  },

  async getQuestionsByBank(bankId, { archived = false } = {}) {
    const numericBankId = Number(bankId)

    return questions
      .filter(
        (question) =>
          question.bankId === numericBankId &&
          Boolean(question.isArchived) === Boolean(archived),
      )
      .map(enrichQuestion)
  },

  async getForms() {
    return forms.map((form) => ({
      ...form,
      questionIds: [...form.questionIds],
    }))
  },

  async getFormsByBank(bankId) {
    return forms
      .filter((form) => form.bankId === Number(bankId))
      .map((form) => ({
        ...form,
        questionIds: [...form.questionIds],
      }))
  },

  async createBank(bankData) {
    const bankName = bankData.name?.trim()
    if (!bankName) {
      throw new Error('Bank name is required.')
    }

    const semester = normalizeAndValidateSemester(bankData.semester)
    const duplicateBank = banks.some((bank) => bank.semester === semester)

    if (duplicateBank) {
      throw new Error(`A question bank already exists for ${semester}.`)
    }

    const nextId =
      banks.length > 0 ? Math.max(...banks.map((bank) => bank.id)) + 1 : 1

    const newBank = {
      id: nextId,
      name: bankName,
      semester,
    }

    banks.push(newBank)
    return enrichBank(newBank)
  },

  async updateBank(bankId, bankData) {
    const numericBankId = Number(bankId)
    const targetBank = banks.find((bank) => bank.id === numericBankId)

    if (!targetBank) {
      throw new Error('Selected question bank does not exist.')
    }

    const bankName = bankData.name?.trim()
    if (!bankName) {
      throw new Error('Bank name is required.')
    }

    const semester = normalizeAndValidateSemester(bankData.semester)
    const duplicateBank = banks.some(
      (bank) => bank.id !== numericBankId && bank.semester === semester,
    )

    if (duplicateBank) {
      throw new Error(`A question bank already exists for ${semester}.`)
    }

    targetBank.name = bankName
    targetBank.semester = semester

    return enrichBank(targetBank)
  },

  async addQuestion(questionData) {
    const bankId = Number(questionData.bankId)
    const bankExists = banks.some((bank) => bank.id === bankId)

    if (!bankExists) {
      throw new Error('Selected question bank does not exist.')
    }

    const validated = validateQuestionPayload(bankId, questionData)
    const nextId =
      questions.length > 0
        ? Math.max(...questions.map((question) => question.id)) + 1
        : 1

    const newQuestion = {
      id: nextId,
      bankId,
      ...validated,
      isArchived: false,
      archivedAt: null,
    }

    questions.push(newQuestion)
    return enrichQuestion(newQuestion)
  },

  async updateQuestion(questionId, questionData) {
    const numericId = Number(questionId)
    const targetQuestion = questions.find((q) => q.id === numericId)

    if (!targetQuestion) {
      throw new Error('Selected question does not exist.')
    }

    if (targetQuestion.isArchived) {
      throw new Error(
        'Archived questions cannot be modified. Restore the question first.',
      )
    }

    if (getQuestionUsageCount(targetQuestion) > 0) {
      throw new Error(
        'This question is currently used in one or more feedback forms and cannot be modified.',
      )
    }

    const validated = validateQuestionPayload(
      targetQuestion.bankId,
      questionData,
      numericId,
    )

    targetQuestion.code = validated.code
    targetQuestion.question = validated.question
    targetQuestion.type = validated.type
    targetQuestion.options = validated.options
    targetQuestion.rowCount = validated.rowCount

    return enrichQuestion(targetQuestion)
  },

  async deleteQuestion(questionId) {
    const numericId = Number(questionId)
    const index = questions.findIndex((q) => q.id === numericId)

    if (index === -1) {
      throw new Error('Selected question does not exist.')
    }

    const targetQuestion = questions[index]
    if (getQuestionUsageCount(targetQuestion) > 0) {
      throw new Error(
        'This question is currently used in one or more feedback forms and cannot be permanently deleted. Archive it instead.',
      )
    }

    questions.splice(index, 1)
    return { deletedId: numericId }
  },

  async archiveQuestion(questionId) {
    const numericId = Number(questionId)
    const targetQuestion = questions.find((q) => q.id === numericId)

    if (!targetQuestion) {
      throw new Error('Selected question does not exist.')
    }

    if (targetQuestion.isArchived) {
      throw new Error('Question is already archived.')
    }

    targetQuestion.isArchived = true
    targetQuestion.archivedAt = new Date().toISOString()

    return enrichQuestion(targetQuestion)
  },

  async restoreQuestion(questionId) {
    const numericId = Number(questionId)
    const targetQuestion = questions.find((q) => q.id === numericId)

    if (!targetQuestion) {
      throw new Error('Selected question does not exist.')
    }

    if (!targetQuestion.isArchived) {
      throw new Error('Question is not archived.')
    }

    targetQuestion.isArchived = false
    targetQuestion.archivedAt = null

    return enrichQuestion(targetQuestion)
  },

  async bulkImportQuestions(bankId, rows) {
    const numericBankId = Number(bankId)
    const bankExists = banks.some((bank) => bank.id === numericBankId)

    if (!bankExists) {
      throw new Error('Selected question bank does not exist.')
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('No valid questions provided for import.')
    }

    const importedQuestions = []
    const failures = []

    for (const row of rows) {
      try {
        const created = await this.addQuestion({
          bankId: numericBankId,
          code: row.code,
          question: row.question,
          type: row.type,
          options: row.options,
          rowCount: row.rowCount,
        })
        importedQuestions.push(created)
      } catch (err) {
        failures.push({
          rowNumber: row.rowNumber ?? null,
          code: row.code ?? '',
          question: row.question ?? '',
          reason: err instanceof Error ? err.message : 'Failed to import row.',
        })
      }
    }

    return {
      totalAttempted: rows.length,
      importedCount: importedQuestions.length,
      failedCount: failures.length,
      importedQuestions,
      failures,
    }
  },

  async createForm(formData) {
    const bankId = Number(formData.bankId)
    const formName = formData.name?.trim()

    const bankExists = banks.some((bank) => bank.id === bankId)

    if (!bankExists) {
      throw new Error('Selected question bank does not exist.')
    }

    if (!formName) {
      throw new Error('Form name is required.')
    }

    const duplicateForm = forms.some(
      (form) =>
        form.bankId === bankId &&
        form.name.toLowerCase() === formName.toLowerCase(),
    )

    if (duplicateForm) {
      throw new Error('A form with this name already exists in this bank.')
    }

    const nextId =
      forms.length > 0 ? Math.max(...forms.map((form) => form.id)) + 1 : 1

    const newForm = {
      id: nextId,
      bankId,
      name: formName,
      questionIds: [],
      createdAt: new Date().toISOString(),
    }

    forms.push(newForm)

    return {
      ...newForm,
      questionIds: [...newForm.questionIds],
    }
  },

  async assignQuestionsToForm(formId, questionIds) {
    const numericFormId = Number(formId)
    const form = forms.find((item) => item.id === numericFormId)

    if (!form) {
      throw new Error('Selected form does not exist.')
    }

    const normalizedQuestionIds = [...new Set(questionIds.map(Number))]

    const bankQuestions = questions.filter(
      (question) => question.bankId === form.bankId && !question.isArchived,
    )

    const validQuestionIds = bankQuestions.map((question) => question.id)
    const invalidQuestionIds = normalizedQuestionIds.filter(
      (questionId) => !validQuestionIds.includes(questionId),
    )

    if (invalidQuestionIds.length > 0) {
      throw new Error(
        'Some selected questions do not belong to this active question bank.',
      )
    }

    form.questionIds = normalizedQuestionIds

    return {
      ...form,
      questionIds: [...form.questionIds],
    }
  },
}
