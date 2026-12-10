import { fetchBanks, postBank } from "./bankApi";
import {
  fetchQuestions,
  patchQuestion,
  patchQuestionArchived,
  postQuestion,
} from "./questionApi";

export const SUPPORTED_QUESTION_TYPES = [
  "Email",
  "Paragraph",
  "Linear scale",
  "Multiple choice",
  "Dropdown",
  "Multiple-choice grid",
];

export const OPTION_REQUIRED_TYPES = new Set([
  "Linear scale",
  "Multiple choice",
  "Dropdown",
  "Multiple-choice grid",
]);

const banks = [];

const questions = [];

// Forms referencing bank questions (drives inForms & lock state)
const forms = [];

function enrichBank(bank) {
  const bankQuestions = questions.filter((q) => q.bankId === bank.id);
  return {
    ...bank,
    questionCount: bankQuestions.filter((q) => !q.isArchived).length,
    archivedCount: bankQuestions.filter((q) => Boolean(q.isArchived)).length,
    surveyCount: forms.filter((form) => form.bankId === bank.id).length,
  };
}

function normalizeAndValidateSemester(rawSemester) {
  const semesterMatch = rawSemester?.trim().match(/^Sem\s+(\d+)$/i);
  if (!semesterMatch) {
    throw new Error("Please select a valid semester.");
  }

  const semesterNumber = Number(semesterMatch[1]);
  if (semesterNumber < 1 || semesterNumber > 8) {
    throw new Error("Semester must be between 1 and 8.");
  }

  return `Sem ${semesterNumber}`;
}

export const questionBankService = {
  async getBanks() {
    const list = await fetchBanks();
    // Keeps the still-mocked question functions aware of real bank IDs
    banks.splice(0, banks.length, ...list);
    return list;
  },

  async getQuestionsByBank(bankId, { archived = false } = {}) {
    return fetchQuestions(bankId, { archived });
  },

  async getForms() {
    return forms.map((form) => ({
      ...form,
      questionIds: [...form.questionIds],
    }));
  },

  async getFormsByBank(bankId) {
    return forms
      .filter((form) => form.bankId === Number(bankId))
      .map((form) => ({
        ...form,
        questionIds: [...form.questionIds],
      }));
  },

  async createBank(bankData) {
    return postBank(bankData);
  },

  async updateBank(bankId, bankData) {
    const numericBankId = Number(bankId);
    const targetBank = banks.find((bank) => bank.id === numericBankId);

    if (!targetBank) {
      throw new Error("Selected question bank does not exist.");
    }

    const bankName = bankData.name?.trim();
    if (!bankName) {
      throw new Error("Bank name is required.");
    }

    const semester = normalizeAndValidateSemester(bankData.semester);
    const duplicateBank = banks.some(
      (bank) => bank.id !== numericBankId && bank.semester === semester,
    );

    if (duplicateBank) {
      throw new Error(`A question bank already exists for ${semester}.`);
    }

    targetBank.name = bankName;
    targetBank.semester = semester;

    return enrichBank(targetBank);
  },

  async addQuestion(questionData) {
    return postQuestion(Number(questionData.bankId), questionData);
  },

  async updateQuestion(questionId, questionData) {
    return patchQuestion(Number(questionId), questionData);
  },

  async deleteQuestion() {
    throw new Error(
      "Permanent delete is not available: the backend has no delete API for questions.",
    );
  },

  async archiveQuestion(questionId) {
    return patchQuestionArchived(Number(questionId), true);
  },

  async restoreQuestion(questionId) {
    return patchQuestionArchived(Number(questionId), false);
  },

  async bulkImportQuestions(bankId, rows) {
    const numericBankId = Number(bankId);
    const bankExists = banks.some((bank) => bank.id === numericBankId);

    if (!bankExists) {
      throw new Error("Selected question bank does not exist.");
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error("No valid questions provided for import.");
    }

    const importedQuestions = [];
    const failures = [];

    for (const row of rows) {
      try {
        const created = await this.addQuestion({
          bankId: numericBankId,
          code: row.code,
          question: row.question,
          type: row.type,
          options: row.options,
          rowCount: row.rowCount,
        });
        importedQuestions.push(created);
      } catch (err) {
        failures.push({
          rowNumber: row.rowNumber ?? null,
          code: row.code ?? "",
          question: row.question ?? "",
          reason: err instanceof Error ? err.message : "Failed to import row.",
        });
      }
    }

    return {
      totalAttempted: rows.length,
      importedCount: importedQuestions.length,
      failedCount: failures.length,
      importedQuestions,
      failures,
    };
  },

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

  async assignQuestionsToForm(formId, questionIds) {
    const numericFormId = Number(formId);
    const form = forms.find((item) => item.id === numericFormId);

    if (!form) {
      throw new Error("Selected form does not exist.");
    }

    const normalizedQuestionIds = [...new Set(questionIds.map(Number))];

    const bankQuestions = questions.filter(
      (question) => question.bankId === form.bankId && !question.isArchived,
    );

    const validQuestionIds = bankQuestions.map((question) => question.id);
    const invalidQuestionIds = normalizedQuestionIds.filter(
      (questionId) => !validQuestionIds.includes(questionId),
    );

    if (invalidQuestionIds.length > 0) {
      throw new Error(
        "Some selected questions do not belong to this active question bank.",
      );
    }

    form.questionIds = normalizedQuestionIds;

    return {
      ...form,
      questionIds: [...form.questionIds],
    };
  },
};
