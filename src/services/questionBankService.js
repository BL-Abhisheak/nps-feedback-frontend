const banks = [
  {
    id: 3,
    name: "Semester 3 common bank",
    semester: "Sem 3",
    surveyCount: 2,
  },
  {
    id: 5,
    name: "Semester 5 common bank",
    semester: "Sem 5",
    surveyCount: 1,
  },
];

let questions = [
  {
    id: 1,
    bankId: 3,
    code: "Q_EMAIL",
    question: "Email",
    type: "Email",
    options: [],
    inForms: 3,
  },
  {
    id: 2,
    bankId: 3,
    code: "Q_RECOMMEND",
    question:
      "How likely are you to recommend the STEP session to a fellow student?",
    type: "Linear scale",
    options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
    inForms: 3,
  },
  {
    id: 3,
    bankId: 3,
    code: "Q_LIKED",
    question: "What did you like most about the STEP session?",
    type: "Paragraph",
    options: [],
    inForms: 3,
  },
  {
    id: 4,
    bankId: 3,
    code: "Q_IMPROVE",
    question: "What could be better in the STEP session?",
    type: "Paragraph",
    options: [],
    inForms: 3,
  },
  {
    id: 5,
    bankId: 3,
    code: "Q_COVERAGE",
    question: "Session coverage checklist",
    type: "Multiple-choice grid",
    options: ["Yes", "No"],
    rowCount: 7,
    inForms: 1,
  },
  {
    id: 6,
    bankId: 3,
    code: "Q_PACE",
    question: "How was the pace of this week's sessions?",
    type: "Multiple choice",
    options: ["Too slow", "Just right", "Too fast"],
    inForms: 2,
  },
  {
    id: 7,
    bankId: 3,
    code: "Q_MENTOR",
    question: "How clearly did your mentor explain this week's concepts?",
    type: "Linear scale",
    options: ["1", "2", "3", "4", "5"],
    inForms: 1,
  },
  {
    id: 8,
    bankId: 3,
    code: "Q_INFRA",
    question: "How did the lab systems work this week?",
    type: "Dropdown",
    options: ["Worked well", "Minor issues", "Major issues"],
    inForms: 1,
  },
  {
    id: 9,
    bankId: 5,
    code: "Q_EMAIL",
    question: "Email",
    type: "Email",
    options: [],
    inForms: 1,
  },
  {
    id: 10,
    bankId: 5,
    code: "Q_RECOMMEND",
    question:
      "How likely are you to recommend the training to a fellow student?",
    type: "Linear scale",
    options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
    inForms: 1,
  },
];

// Forms mock data
let forms = [];

export const questionBankService = {
  // Get all question banks
  async getBanks() {
    return banks.map((bank) => ({
      ...bank,
      questionCount: questions.filter((question) => question.bankId === bank.id)
        .length,
      surveyCount: forms.filter((form) => form.bankId === bank.id).length,
    }));
  },

  // Get questions for a bank with dynamically calculated IN FORMS count
  async getQuestionsByBank(bankId) {
    const numericBankId = Number(bankId);

    return questions
      .filter((question) => question.bankId === numericBankId)
      .map((question) => ({
        ...question,
        inForms: forms.filter(
          (form) =>
            form.bankId === numericBankId &&
            form.questionIds.includes(question.id),
        ).length,
      }));
  },

  // Get all forms
  async getForms() {
    return forms.map((form) => ({
      ...form,
      questionIds: [...form.questionIds],
    }));
  },

  // Get forms for a particular bank
  async getFormsByBank(bankId) {
    return forms
      .filter((form) => form.bankId === Number(bankId))
      .map((form) => ({
        ...form,
        questionIds: [...form.questionIds],
      }));
  },

  // Create a new question bank
  async createBank(bankData) {
    const bankName = bankData.name?.trim();
    const semesterMatch = bankData.semester?.match(/^Sem\s+(\d+)$/i);

    if (!bankName) {
      throw new Error("Bank name is required.");
    }

    if (!semesterMatch) {
      throw new Error("Please select a valid semester.");
    }

    const semesterNumber = Number(semesterMatch[1]);

    if (semesterNumber < 1 || semesterNumber > 8) {
      throw new Error("Semester must be between 1 and 8.");
    }

    const semester = `Sem ${semesterNumber}`;

    const duplicateBank = banks.some((bank) => bank.semester === semester);

    if (duplicateBank) {
      throw new Error(`A question bank already exists for ${semester}.`);
    }

    const nextId =
      banks.length > 0 ? Math.max(...banks.map((bank) => bank.id)) + 1 : 1;

    const newBank = {
      id: nextId,
      name: bankName,
      semester,
      surveyCount: 0,
      questionCount: 0,
    };

    banks.push(newBank);

    return { ...newBank };
  },

  // Add a new question
  async addQuestion(questionData) {
    const bankId = Number(questionData.bankId);

    const bankExists = banks.some((bank) => bank.id === bankId);

    if (!bankExists) {
      throw new Error("Selected question bank does not exist.");
    }

    const normalizedCode = questionData.code?.trim().toUpperCase();
    const normalizedQuestion = questionData.question?.trim();

    if (!normalizedCode || !normalizedQuestion) {
      throw new Error("Question code and question are required.");
    }

    const duplicateQuestion = questions.some(
      (question) =>
        question.bankId === bankId &&
        question.code.toUpperCase() === normalizedCode,
    );

    if (duplicateQuestion) {
      throw new Error(
        "A question with this code already exists in the selected bank.",
      );
    }

    const nextId =
      questions.length > 0
        ? Math.max(...questions.map((question) => question.id)) + 1
        : 1;

    const newQuestion = {
      id: nextId,
      bankId,
      code: normalizedCode,
      question: normalizedQuestion,
      type: questionData.type,
      options: questionData.options ?? [],
      rowCount: questionData.rowCount ?? 0,
      inForms: 0,
    };

    questions.push(newQuestion);

    return { ...newQuestion };
  },

  // Create a form
  async createForm(formData) {
    const bankId = Number(formData.bankId);
    const formName = formData.name?.trim();

    const bankExists = banks.some((bank) => bank.id === bankId);

    if (!bankExists) {
      throw new Error("Selected question bank does not exist.");
    }

    if (!formName) {
      throw new Error("Form name is required.");
    }

    const duplicateForm = forms.some(
      (form) =>
        form.bankId === bankId &&
        form.name.toLowerCase() === formName.toLowerCase(),
    );

    if (duplicateForm) {
      throw new Error("A form with this name already exists in this bank.");
    }

    const nextId =
      forms.length > 0 ? Math.max(...forms.map((form) => form.id)) + 1 : 1;

    const newForm = {
      id: nextId,
      bankId,
      name: formName,
      questionIds: [],
      createdAt: new Date().toISOString(),
    };

    forms.push(newForm);

    return {
      ...newForm,
      questionIds: [...newForm.questionIds],
    };
  },

  // Assign questions to a form
  async assignQuestionsToForm(formId, questionIds) {
    const numericFormId = Number(formId);

    const form = forms.find((item) => item.id === numericFormId);

    if (!form) {
      throw new Error("Selected form does not exist.");
    }

    const normalizedQuestionIds = [...new Set(questionIds.map(Number))];

    const bankQuestions = questions.filter(
      (question) => question.bankId === form.bankId,
    );

    const validQuestionIds = bankQuestions.map((question) => question.id);

    const invalidQuestionIds = normalizedQuestionIds.filter(
      (questionId) => !validQuestionIds.includes(questionId),
    );

    if (invalidQuestionIds.length > 0) {
      throw new Error(
        "Some selected questions do not belong to this question bank.",
      );
    }

    // Save the selected questions to the form
    form.questionIds = normalizedQuestionIds;

    return {
      ...form,
      questionIds: [...form.questionIds],
    };
  },
};
