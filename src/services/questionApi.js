import { apiRequest } from "./apiClient";

const TYPE_TO_API = {
  Email: "EMAIL",
  Paragraph: "PARAGRAPH",
  "Linear scale": "LINEAR_SCALE",
  "Multiple choice": "MCQ",
  Dropdown: "DROPDOWN",
  "Multiple-choice grid": "GRID",
};

const TYPE_TO_UI = {
  ...Object.fromEntries(
    Object.entries(TYPE_TO_API).map(([ui, api]) => [api, ui]),
  ),
  SHORT_TEXT: "Short text",
  CHECKBOX: "Checkbox",
};

function buildOptions(labels = [], optionRole) {
  return labels.map((label, index) => ({
    label,
    value: label.slice(0, 50),
    optionRole,
    sortOrder: index + 1,
  }));
}

function toApiPayload(data) {
  const type = TYPE_TO_API[data.type];
  if (!type) {
    throw new Error(`Unsupported question type: ${data.type || "empty"}.`);
  }

  const payload = {
    code: data.code.trim().toUpperCase(),
    text: data.question.trim(),
    type,
    nps: type === "LINEAR_SCALE" && Boolean(data.nps),
  };

  if (type === "LINEAR_SCALE") {
    // CSV import sends the scale as a list of options, the form sends min/max
    payload.config = {
      min: Number(data.min ?? data.options?.[0]),
      max: Number(data.max ?? data.options?.[data.options.length - 1]),
      minLabel: data.minLabel?.trim() || null,
      maxLabel: data.maxLabel?.trim() || null,
    };
  } else if (type === "MCQ" || type === "DROPDOWN") {
    payload.options = buildOptions(data.options, "CHOICE");
  } else if (type === "GRID") {
    payload.options = [
      ...buildOptions(data.gridRows, "GRID_ROW"),
      ...buildOptions(data.options, "GRID_COLUMN"),
    ];
  }

  return payload;
}

function toUiQuestion(question) {
  const sorted = [...(question.options ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
  const labelsFor = (role) =>
    sorted.filter((o) => o.optionRole === role).map((o) => o.label);

  const gridRows = labelsFor("GRID_ROW");
  let options =
    question.type === "GRID" ? labelsFor("GRID_COLUMN") : labelsFor("CHOICE");

  if (question.type === "LINEAR_SCALE" && question.config) {
    const { min, max } = question.config;
    options = Array.from({ length: max - min + 1 }, (_, i) => String(min + i));
  }

  return {
    id: question.questionId,
    bankId: question.bankId,
    code: question.code,
    question: question.text,
    type: TYPE_TO_UI[question.type] ?? question.type,
    options,
    gridRows,
    rowCount: gridRows.length,
    min: question.config?.min,
    max: question.config?.max,
    minLabel: question.config?.minLabel ?? "",
    maxLabel: question.config?.maxLabel ?? "",
    nps: question.nps,
    isArchived: question.archived,
    isLocked: question.locked,
    inForms: question.inForms,
  };
}

export async function fetchQuestions(bankId, { archived = false } = {}) {
  const data = await apiRequest(`/api/banks/${bankId}/questions`, {
    params: { includeArchived: archived },
  });
  return data.map(toUiQuestion).filter((q) => q.isArchived === archived);
}

// Sends a write request and shows the backend's field messages when it fails
async function saveQuestion(path, options) {
  try {
    return toUiQuestion(await apiRequest(path, options));
  } catch (error) {
    const fieldMessages = error.details?.fieldErrors;
    if (Array.isArray(fieldMessages) && fieldMessages.length > 0) {
      throw new Error(fieldMessages.map((item) => item.message).join(" "), {
        cause: error,
      });
    }
    throw error;
  }
}

export function postQuestion(bankId, questionData) {
  return saveQuestion(`/api/banks/${bankId}/questions`, {
    method: "POST",
    body: toApiPayload(questionData),
  });
}

export function patchQuestion(questionId, questionData) {
  return saveQuestion(`/api/questions/${questionId}`, {
    method: "PATCH",
    body: toApiPayload(questionData),
  });
}

export function patchQuestionArchived(questionId, archived) {
  const action = archived ? "archive" : "restore";
  return saveQuestion(`/api/questions/${questionId}/${action}`, {
    method: "PATCH",
  });
}

export async function postQuestionImport(bankId, rows) {
  const result = await apiRequest(`/api/banks/${bankId}/questions/import`, {
    method: "POST",
    body: { questions: rows.map(toApiPayload) },
  });

  return {
    totalAttempted: result.totalRows,
    importedCount: result.importedCount,
    failedCount: result.failedCount,
    importedQuestions: result.importedQuestions.map(toUiQuestion),
    failures: result.errors.map((item) => {
      // The backend counts rows in the request (from 1), not lines in the CSV
      const row = rows[item.rowNumber - 1];
      const fieldMessages = (item.fieldErrors ?? []).map((e) => e.message);
      return {
        rowNumber: row?.rowNumber ?? item.rowNumber,
        code: item.code ?? row?.code ?? "",
        question: row?.question ?? "",
        reason: fieldMessages.join(" ") || item.message,
      };
    }),
  };
}
