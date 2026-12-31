// import { DEV_MASTER_DATA, DEV_QUESTION_BANKS } from '../config/devSurveyMasterData'
// import { IS_DEV_AUTH_BYPASS } from '../config/env'
// import { getAuthToken } from '../utils/storage'
// import { apiRequest } from './apiClient'

// const DEV_FORMS_STORAGE_KEY = 'nps_dev_survey_groups'

// function readLocalGroups() {
//   try {
//     const raw = sessionStorage.getItem(DEV_FORMS_STORAGE_KEY)
//     return raw ? JSON.parse(raw) : []
//   } catch {
//     return []
//   }
// }

// function writeLocalGroups(groups) {
//   try {
//     sessionStorage.setItem(DEV_FORMS_STORAGE_KEY, JSON.stringify(groups))
//   } catch {
//     // Ignore storage errors in restricted browser contexts.
//   }
// }

// function shouldUseLocalDevStore(error) {
//   if (!IS_DEV_AUTH_BYPASS) {
//     return false
//   }
//   if (!getAuthToken()) {
//     return true
//   }
//   return Boolean(error?.isNetworkError)
// }

// function groupScopesByCoe(items) {
//   if (!Array.isArray(items)) {
//     return []
//   }

//   if (items.length > 0 && Array.isArray(items[0].scopes)) {
//     return items
//   }

//   const byCoe = new Map()
//   items.forEach((scope) => {
//     const coeId = String(scope.coeId ?? scope.coe_id ?? scope.coeName ?? 'unknown')
//     const coeName = scope.coeName ?? scope.coe_name ?? coeId
//     if (!byCoe.has(coeId)) {
//       byCoe.set(coeId, {
//         coeId,
//         coeName,
//         totalLabs: 0,
//         scopes: [],
//       })
//     }
//     const group = byCoe.get(coeId)
//     const labsCount = Number(scope.labsCount ?? scope.labs_count ?? 0)
//     group.totalLabs += labsCount
//     group.scopes.push({
//       scopeId:
//         scope.scopeId ??
//         scope.id ??
//         `${coeId}-${scope.labType ?? scope.lab_type}-${scope.academicYear ?? scope.academic_year}-${scope.semester}`,
//       coeId,
//       coeName,
//       labType: scope.labType ?? scope.lab_type ?? '',
//       academicYear: scope.academicYear ?? scope.academic_year ?? '',
//       semester: scope.semester ?? '',
//       labsCount,
//       form: scope.form ?? null,
//       waves: Array.isArray(scope.waves) ? scope.waves : [],
//       latestNps: scope.latestNps ?? scope.latest_nps ?? null,
//     })
//   })

//   return Array.from(byCoe.values())
// }

// /**
//  * Fetches survey form scopes grouped by CoE.
//  * Starts empty in local dev bypass mode until forms are created.
//  */
// export async function fetchSurveyFormScopes() {
//   if (shouldUseLocalDevStore()) {
//     return {
//       groups: readLocalGroups(),
//     }
//   }

//   try {
//     const data = await apiRequest('/forms')
//     const rawList = Array.isArray(data) ? data : data?.items ?? data?.coes ?? []
//     return {
//       groups: groupScopesByCoe(rawList),
//     }
//   } catch (error) {
//     if (shouldUseLocalDevStore(error)) {
//       return {
//         groups: readLocalGroups(),
//       }
//     }
//     throw error
//   }
// }

// /**
//  * Fetches master scope lists (CoEs, lab types, academic years, semesters).
//  */
// export async function fetchSurveyScopeOptions() {
//   if (shouldUseLocalDevStore()) {
//     return structuredClone(DEV_MASTER_DATA)
//   }

//   try {
//     const data = await apiRequest('/master-data/scopes')
//     return {
//       coes: Array.isArray(data?.coes) ? data.coes : [],
//       labTypes: Array.isArray(data?.labTypes) ? data.labTypes : [],
//       academicYears: Array.isArray(data?.academicYears) ? data.academicYears : [],
//       semesters: Array.isArray(data?.semesters) ? data.semesters : [],
//     }
//   } catch (error) {
//     if (shouldUseLocalDevStore(error)) {
//       return structuredClone(DEV_MASTER_DATA)
//     }
//     throw error
//   }
// }

// /**
//  * Fetches question banks available for creating a survey form.
//  */
// export async function fetchQuestionBanksForWizard() {
//   if (shouldUseLocalDevStore()) {
//     return {
//       banks: structuredClone(DEV_QUESTION_BANKS),
//     }
//   }

//   try {
//     const data = await apiRequest('/banks')
//     const banks = Array.isArray(data) ? data : data?.items ?? data?.banks ?? []
//     return { banks }
//   } catch (error) {
//     if (shouldUseLocalDevStore(error)) {
//       return {
//         banks: structuredClone(DEV_QUESTION_BANKS),
//       }
//     }
//     throw error
//   }
// }

// function createFormInLocalStore(payload) {
//   const groups = readLocalGroups()
//   const normalizedCoeName = payload.coeName.trim()
//   const normalizedCoeId = (payload.coeId || normalizedCoeName)
//     .trim()
//     .toLowerCase()
//     .replace(/\s+/g, '-')

//   const createdForm = {
//     id: `form-${Date.now()}`,
//     name: payload.name,
//     description: payload.description || '',
//     version: 1,
//     status: 'AWAITING_ASSIGNMENT',
//     assignedLabsCount: 0,
//     questionCount: payload.questionIds?.length ?? 0,
//     questionIds: payload.questionIds ?? [],
//     bankId: payload.bankId || '',
//   }

//   let targetGroup = groups.find(
//     (group) =>
//       group.coeId === normalizedCoeId ||
//       group.coeName.toLowerCase() === normalizedCoeName.toLowerCase(),
//   )

//   if (!targetGroup) {
//     targetGroup = {
//       coeId: normalizedCoeId,
//       coeName: normalizedCoeName,
//       totalLabs: 0,
//       scopes: [],
//     }
//     groups.push(targetGroup)
//   }

//   const existingScope = targetGroup.scopes.find(
//     (scope) =>
//       scope.labType.toLowerCase() === payload.labType.toLowerCase() &&
//       scope.academicYear.toLowerCase() === payload.academicYear.toLowerCase() &&
//       scope.semester.toLowerCase() === payload.semester.toLowerCase(),
//   )

//   if (existingScope) {
//     existingScope.form = createdForm
//   } else {
//     targetGroup.scopes.push({
//       scopeId: `${normalizedCoeId}-${payload.labType}-${payload.academicYear}-${payload.semester}`
//         .toLowerCase()
//         .replace(/\s+/g, '-'),
//       coeId: targetGroup.coeId,
//       coeName: targetGroup.coeName,
//       labType: payload.labType,
//       academicYear: payload.academicYear,
//       semester: payload.semester,
//       labsCount: 0,
//       form: createdForm,
//       waves: [],
//       latestNps: null,
//     })
//   }

//   writeLocalGroups(groups)
//   return createdForm
// }

// /**
//  * Creates a new survey form for a CoE, lab type, academic year, and semester scope.
//  */
// export async function createSurveyForm(payload) {
//   if (shouldUseLocalDevStore()) {
//     return createFormInLocalStore(payload)
//   }

//   try {
//     return await apiRequest('/forms', {
//       method: 'POST',
//       body: {
//         coeId: payload.coeId,
//         coeName: payload.coeName,
//         labType: payload.labType,
//         academicYear: payload.academicYear,
//         semester: payload.semester,
//         name: payload.name,
//         description: payload.description,
//         bankId: payload.bankId,
//         questionIds: payload.questionIds,
//       },
//     })
//   } catch (error) {
//     if (shouldUseLocalDevStore(error)) {
//       return createFormInLocalStore(payload)
//     }
//     throw error
//   }
// }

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

const QUESTION_TYPE_LABELS = {
  LINEAR_SCALE: "Linear scale",
  PARAGRAPH: "Paragraph",
  SHORT_TEXT: "Short text",
  EMAIL: "Email",
  MCQ: "Multiple choice",
  CHECKBOX: "Checkboxes",
  DROPDOWN: "Dropdown",
  GRID: "Multiple-choice grid",
};

function normalizeFormQuestion(item) {
  const type = item.type ?? "SHORT_TEXT";
  return {
    formQuestionId: item.formQuestionId ?? null,
    formId: item.formId ?? null,
    questionId: item.questionId ?? item.id ?? null,
    parentFormQuestionId: item.parentFormQuestionId ?? null,
    bankId: item.bankId ?? null,
    code: item.code ?? "",
    originalText: item.originalText ?? item.effectiveText ?? "",
    rewordedText: item.rewordedText ?? "",
    effectiveText: item.effectiveText ?? item.rewordedText ?? item.originalText ?? "",
    type,
    typeLabel: QUESTION_TYPE_LABELS[type] ?? type,
    nps: Boolean(item.nps),
    sortOrder: item.sortOrder ?? 0,
    isRequired: item.isRequired ?? true,
  };
}

/**
 * Fetches the ordered questions mapped to a survey form.
 * Endpoint: GET /forms/{formId}/questions
 */
export async function fetchFormQuestions(formId) {
  const data = await getData(`/forms/${formId}/questions`);
  return Array.isArray(data) ? data.map(normalizeFormQuestion) : [];
}

/**
 * Replaces the ordered questions mapped to a survey form.
 * Endpoint: PUT /forms/{formId}/questions
 */
export async function saveFormQuestions(formId, questions) {
  const response = await apiRequest(`/forms/${formId}/questions`, {
    method: "PUT",
    body: {
      questions: (questions || []).map((item) => ({
        questionId: Number(item.questionId ?? item.id),
        isRequired: item.isRequired ?? true,
        rewordedText: item.rewordedText?.trim() || null,
      })),
    },
  });
  return Array.isArray(response?.data)
    ? response.data.map(normalizeFormQuestion)
    : [];
}

/**
 * Fetches the learner-ready render payload for a survey form (FORM-BE-08).
 * Endpoint: GET /forms/{formId}/render
 */
export async function fetchSurveyFormRenderPayload(formId) {
  const response = await apiRequest(`/forms/${formId}/render`);
  return response?.data ?? response;
}

export const fetchFormRender = fetchSurveyFormRenderPayload;

/** Updates the name and/or description of a form. */
export async function updateSurveyForm(formId, changes) {
  const response = await apiRequest(`/forms/${formId}`, {
    method: "PATCH",
    body: changes,
  });
  return toForm(response.data);
}

/**
 * Lists all versions of a survey form in the same scope, newest first (FORM-BE-04).
 * Endpoint: GET /forms/{formId}/versions
 */
export async function fetchSurveyFormVersions(formId) {
  const data = await getData(`/forms/${formId}/versions`);
  return Array.isArray(data) ? data.map(toForm) : [];
}

/**
 * Creates a DRAFT v+1 copy of the form and its question mappings (FORM-BE-04).
 * Endpoint: POST /forms/{formId}/versions
 */
export async function createNewSurveyFormVersion(formId) {
  const response = await apiRequest(`/forms/${formId}/versions`, {
    method: "POST",
  });
  return toForm(response.data);
}

/**
 * Fetches the processing specification JSON for a survey form (FORM-BE-06).
 * Endpoint: GET /forms/{formId}/processing-spec
 */
export async function fetchProcessingSpec(formId) {
  const response = await apiRequest(`/forms/${formId}/processing-spec`);
  return response?.data ?? { formCode: "", fields: [] };
}

/**
 * Saves and validates the processing specification JSON for a survey form (FORM-BE-06).
 * Endpoint: PUT /forms/{formId}/processing-spec
 */
export async function saveProcessingSpec(formId, spec) {
  const response = await apiRequest(`/forms/${formId}/processing-spec`, {
    method: "PUT",
    body: spec,
  });
  return response?.data ?? spec;
}

function normalizeAssignment(item) {
  return {
    formId: item.formId ?? null,
    labId: item.labId ?? null,
    labCode: item.labCode ?? "",
    learnerCount: Number(item.learnerCount ?? 0),
    assignedByUserId: item.assignedByUserId ?? null,
    assignedByName: item.assignedByName ?? "",
    assignedAt: item.assignedAt ?? null,
  };
}

/**
 * Fetches all lab assignments for a survey form (FORM-BE-07).
 * Endpoint: GET /forms/{formId}/assignments
 */
export async function fetchFormAssignments(formId) {
  const response = await apiRequest(`/forms/${formId}/assignments`);
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeAssignment);
}

/**
 * Replaces the full set of lab assignments for an ACTIVE survey form (FORM-BE-07).
 * Endpoint: PUT /forms/{formId}/assignments
 */
export async function replaceFormAssignments(formId, labIds) {
  const response = await apiRequest(`/forms/${formId}/assignments`, {
    method: "PUT",
    body: {
      labIds: (labIds || []).map((id) => Number(id)),
    },
  });
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map(normalizeAssignment);
}

/**
 * Fetches labs in a scope that are not yet assigned to any ACTIVE form (FORM-BE-07).
 * Endpoint: GET /forms/unassigned-labs
 */
export async function fetchUnassignedLabsInScope({
  coeId,
  labTypeId,
  academicYearId,
  semesterId,
}) {
  const params = new URLSearchParams({
    coeId: String(coeId),
    labTypeId: String(labTypeId),
    academicYearId: String(academicYearId),
    semesterId: String(semesterId),
  });
  const response = await apiRequest(`/forms/unassigned-labs?${params.toString()}`);
  const list = Array.isArray(response?.data) ? response.data : [];
  return list.map((lab) => ({
    labId: lab.labId ?? lab.id,
    code: lab.code ?? "",
    learnerCount: Number(lab.learnerCount ?? 0),
  }));
}

/**
 * Publishes a DRAFT survey form, transitioning it to ACTIVE.
 * Endpoint: POST /forms/{formId}/publish
 */
export async function publishSurveyForm(formId, requireNps = true) {
  const params = new URLSearchParams({ requireNps: String(Boolean(requireNps)) });
  const response = await apiRequest(`/forms/${formId}/publish?${params.toString()}`, {
    method: "POST",
  });
  return toForm(response.data);
}

/**
 * Retires an ACTIVE survey form, transitioning it to RETIRED.
 * Endpoint: POST /forms/{formId}/retire
 */
export async function retireSurveyForm(formId) {
  const response = await apiRequest(`/forms/${formId}/retire`, {
    method: "POST",
  });
  return toForm(response.data);
}
