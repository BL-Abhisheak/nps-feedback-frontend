import { DEV_MASTER_DATA, DEV_QUESTION_BANKS } from '../config/devSurveyMasterData'
import { IS_DEV_AUTH_BYPASS } from '../config/env'
import { getAuthToken } from '../utils/storage'
import { apiRequest } from './apiClient'

const DEV_FORMS_STORAGE_KEY = 'nps_dev_survey_groups'

function readLocalGroups() {
  try {
    const raw = sessionStorage.getItem(DEV_FORMS_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeLocalGroups(groups) {
  try {
    sessionStorage.setItem(DEV_FORMS_STORAGE_KEY, JSON.stringify(groups))
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
}

function shouldUseLocalDevStore(error) {
  if (!IS_DEV_AUTH_BYPASS) {
    return false
  }
  if (!getAuthToken()) {
    return true
  }
  return Boolean(error?.isNetworkError)
}

function groupScopesByCoe(items) {
  if (!Array.isArray(items)) {
    return []
  }

  if (items.length > 0 && Array.isArray(items[0].scopes)) {
    return items
  }

  const byCoe = new Map()
  items.forEach((scope) => {
    const coeId = String(scope.coeId ?? scope.coe_id ?? scope.coeName ?? 'unknown')
    const coeName = scope.coeName ?? scope.coe_name ?? coeId
    if (!byCoe.has(coeId)) {
      byCoe.set(coeId, {
        coeId,
        coeName,
        totalLabs: 0,
        scopes: [],
      })
    }
    const group = byCoe.get(coeId)
    const labsCount = Number(scope.labsCount ?? scope.labs_count ?? 0)
    group.totalLabs += labsCount
    group.scopes.push({
      scopeId:
        scope.scopeId ??
        scope.id ??
        `${coeId}-${scope.labType ?? scope.lab_type}-${scope.academicYear ?? scope.academic_year}-${scope.semester}`,
      coeId,
      coeName,
      labType: scope.labType ?? scope.lab_type ?? '',
      academicYear: scope.academicYear ?? scope.academic_year ?? '',
      semester: scope.semester ?? '',
      labsCount,
      form: scope.form ?? null,
      waves: Array.isArray(scope.waves) ? scope.waves : [],
      latestNps: scope.latestNps ?? scope.latest_nps ?? null,
    })
  })

  return Array.from(byCoe.values())
}

/**
 * Fetches survey form scopes grouped by CoE.
 * Starts empty in local dev bypass mode until forms are created.
 */
export async function fetchSurveyFormScopes() {
  if (shouldUseLocalDevStore()) {
    return {
      groups: readLocalGroups(),
    }
  }

  try {
    const data = await apiRequest('/forms')
    const rawList = Array.isArray(data) ? data : data?.items ?? data?.coes ?? []
    return {
      groups: groupScopesByCoe(rawList),
    }
  } catch (error) {
    if (shouldUseLocalDevStore(error)) {
      return {
        groups: readLocalGroups(),
      }
    }
    throw error
  }
}

/**
 * Fetches master scope lists (CoEs, lab types, academic years, semesters).
 */
export async function fetchSurveyScopeOptions() {
  if (shouldUseLocalDevStore()) {
    return structuredClone(DEV_MASTER_DATA)
  }

  try {
    const data = await apiRequest('/master-data/scopes')
    return {
      coes: Array.isArray(data?.coes) ? data.coes : [],
      labTypes: Array.isArray(data?.labTypes) ? data.labTypes : [],
      academicYears: Array.isArray(data?.academicYears) ? data.academicYears : [],
      semesters: Array.isArray(data?.semesters) ? data.semesters : [],
    }
  } catch (error) {
    if (shouldUseLocalDevStore(error)) {
      return structuredClone(DEV_MASTER_DATA)
    }
    throw error
  }
}

/**
 * Fetches question banks available for creating a survey form.
 */
export async function fetchQuestionBanksForWizard() {
  if (shouldUseLocalDevStore()) {
    return {
      banks: structuredClone(DEV_QUESTION_BANKS),
    }
  }

  try {
    const data = await apiRequest('/banks')
    const banks = Array.isArray(data) ? data : data?.items ?? data?.banks ?? []
    return { banks }
  } catch (error) {
    if (shouldUseLocalDevStore(error)) {
      return {
        banks: structuredClone(DEV_QUESTION_BANKS),
      }
    }
    throw error
  }
}

function createFormInLocalStore(payload) {
  const groups = readLocalGroups()
  const normalizedCoeName = payload.coeName.trim()
  const normalizedCoeId = (payload.coeId || normalizedCoeName)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')

  const createdForm = {
    id: `form-${Date.now()}`,
    name: payload.name,
    description: payload.description || '',
    version: 1,
    status: 'AWAITING_ASSIGNMENT',
    assignedLabsCount: 0,
    questionCount: payload.questionIds?.length ?? 0,
    questionIds: payload.questionIds ?? [],
    bankId: payload.bankId || '',
  }

  let targetGroup = groups.find(
    (group) =>
      group.coeId === normalizedCoeId ||
      group.coeName.toLowerCase() === normalizedCoeName.toLowerCase(),
  )

  if (!targetGroup) {
    targetGroup = {
      coeId: normalizedCoeId,
      coeName: normalizedCoeName,
      totalLabs: 0,
      scopes: [],
    }
    groups.push(targetGroup)
  }

  const existingScope = targetGroup.scopes.find(
    (scope) =>
      scope.labType.toLowerCase() === payload.labType.toLowerCase() &&
      scope.academicYear.toLowerCase() === payload.academicYear.toLowerCase() &&
      scope.semester.toLowerCase() === payload.semester.toLowerCase(),
  )

  if (existingScope) {
    existingScope.form = createdForm
  } else {
    targetGroup.scopes.push({
      scopeId: `${normalizedCoeId}-${payload.labType}-${payload.academicYear}-${payload.semester}`
        .toLowerCase()
        .replace(/\s+/g, '-'),
      coeId: targetGroup.coeId,
      coeName: targetGroup.coeName,
      labType: payload.labType,
      academicYear: payload.academicYear,
      semester: payload.semester,
      labsCount: 0,
      form: createdForm,
      waves: [],
      latestNps: null,
    })
  }

  writeLocalGroups(groups)
  return createdForm
}

/**
 * Creates a new survey form for a CoE, lab type, academic year, and semester scope.
 */
export async function createSurveyForm(payload) {
  if (shouldUseLocalDevStore()) {
    return createFormInLocalStore(payload)
  }

  try {
    return await apiRequest('/forms', {
      method: 'POST',
      body: {
        coeId: payload.coeId,
        coeName: payload.coeName,
        labType: payload.labType,
        academicYear: payload.academicYear,
        semester: payload.semester,
        name: payload.name,
        description: payload.description,
        bankId: payload.bankId,
        questionIds: payload.questionIds,
      },
    })
  } catch (error) {
    if (shouldUseLocalDevStore(error)) {
      return createFormInLocalStore(payload)
    }
    throw error
  }
}
