import { apiRequest } from "./apiClient";
import { fetchBanks } from "./bankApi";
import { fetchQuestions } from "./questionApi";

/**
 * Survey form and master data API calls.
 * Endpoints (no /api prefix, unlike the question bank endpoints):
 *   GET  /master-data/{coes,lab-types,academic-years,semesters,labs}
 *   GET  /forms, POST /forms, GET /forms/{id}, PATCH /forms/{id}
 * Every response is wrapped as { success, message, data, timestamp }.
 */

async function getData(path, params) {
  const response = await apiRequest(path, { params });
  return response?.data ?? [];
}

/** Loads the dropdown values for the scope (CoE, lab type, year, semester). */
export async function fetchSurveyScopeOptions() {
  const [coes, labTypes, academicYears, semesters] = await Promise.all([
    getData("/master-data/coes"),
    getData("/master-data/lab-types"),
    getData("/master-data/academic-years"),
    getData("/master-data/semesters"),
  ]);

  return {
    coes: coes.map((item) => ({ id: item.coeId, name: item.name })),
    labTypes: labTypes.map((item) => ({ id: item.labTypeId, name: item.name })),
    academicYears: academicYears.map((item) => ({
      id: item.academicYearId,
      name: item.label,
    })),
    semesters: semesters.map((item) => ({
      id: item.semesterId,
      name: item.name,
      semesterNo: item.semesterNo,
    })),
  };
}

/** Loads labs for a scope. Any filter left out is not applied. */
export async function fetchLabs(filters = {}) {
  const labs = await getData("/master-data/labs", {
    coeId: filters.coeId,
    labTypeId: filters.labTypeId,
    academicYearId: filters.academicYearId,
    semesterId: filters.semesterId,
  });
  return labs.map((lab) => ({
    id: lab.labId,
    code: lab.code,
    coeId: lab.coeId,
    labTypeId: lab.labTypeId,
    academicYearId: lab.academicYearId,
    semesterId: lab.semesterId,
    learnerCount: lab.learnerCount ?? 0,
  }));
}

function toForm(form) {
  return {
    id: form.formId,
    name: form.name,
    description: form.description ?? "",
    coeId: form.coeId,
    labTypeId: form.labTypeId,
    academicYearId: form.academicYearId,
    semesterId: form.semesterId,
    version: form.version,
    status: form.status,
    createdAt: form.createdAt,
    assignedLabCount: form.assignedLabCount ?? 0,
  };
}

function scopeKey(item) {
  return [
    item.coeId,
    item.labTypeId,
    item.academicYearId,
    item.semesterId,
  ].join("-");
}

/**
 * Builds the survey forms list grouped by CoE. Scopes come from the labs in
 * master data, so scopes without a form are listed too.
 * Waves and NPS are not returned by the backend yet, so they stay empty.
 */
export async function fetchSurveyFormScopes() {
  const [options, forms, labs] = await Promise.all([
    fetchSurveyScopeOptions(),
    getData("/forms"),
    fetchLabs(),
  ]);

  const nameOf = (list, id) => list.find((item) => item.id === id)?.name ?? "";
  const scopes = new Map();

  labs.forEach((lab) => {
    const key = scopeKey(lab);
    if (!scopes.has(key)) {
      scopes.set(key, {
        scopeId: key,
        coeId: lab.coeId,
        labTypeId: lab.labTypeId,
        academicYearId: lab.academicYearId,
        semesterId: lab.semesterId,
        labsCount: 0,
        learnerCount: 0,
        form: null,
      });
    }
    const scope = scopes.get(key);
    scope.labsCount += 1;
    scope.learnerCount += lab.learnerCount;
  });

  forms.map(toForm).forEach((form) => {
    const key = scopeKey(form);
    if (!scopes.has(key)) {
      scopes.set(key, {
        scopeId: key,
        coeId: form.coeId,
        labTypeId: form.labTypeId,
        academicYearId: form.academicYearId,
        semesterId: form.semesterId,
        labsCount: 0,
        learnerCount: 0,
        form: null,
      });
    }
    scopes.get(key).form = form;
  });

  const groups = new Map();
  scopes.forEach((scope) => {
    if (!groups.has(scope.coeId)) {
      groups.set(scope.coeId, {
        coeId: scope.coeId,
        coeName: nameOf(options.coes, scope.coeId) || `CoE #${scope.coeId}`,
        totalLabs: 0,
        scopes: [],
      });
    }
    const group = groups.get(scope.coeId);
    group.totalLabs += scope.labsCount;
    group.scopes.push({
      ...scope,
      coeName: group.coeName,
      labType: nameOf(options.labTypes, scope.labTypeId),
      academicYear: nameOf(options.academicYears, scope.academicYearId),
      semester: nameOf(options.semesters, scope.semesterId),
      waves: [],
      latestNps: null,
    });
  });

  return {
    groups: Array.from(groups.values()).sort((a, b) =>
      a.coeName.localeCompare(b.coeName),
    ),
  };
}

/** Question banks available when creating a form. */
export async function fetchQuestionBanksForWizard() {
  return { banks: await fetchBanks() };
}

/** Active questions of one bank. */
export function fetchBankQuestions(bankId) {
  return fetchQuestions(bankId, { archived: false });
}

/** Creates a DRAFT v1 form for a scope. */
export async function createSurveyForm(payload) {
  const response = await apiRequest("/forms", {
    method: "POST",
    body: {
      name: payload.name,
      description: payload.description || undefined,
      coeId: payload.coeId,
      labTypeId: payload.labTypeId,
      academicYearId: payload.academicYearId,
      semesterId: payload.semesterId,
    },
  });
  return toForm(response.data);
}

export async function fetchSurveyForm(formId) {
  const response = await apiRequest(`/forms/${formId}`);
  return toForm(response.data);
}

/** Updates the name and/or description of a form. */
export async function updateSurveyForm(formId, changes) {
  const response = await apiRequest(`/forms/${formId}`, {
    method: "PATCH",
    body: changes,
  });
  return toForm(response.data);
}
