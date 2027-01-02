export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  SURVEY_ADMIN: 'SURVEY_ADMIN',
  COE_ADMIN: 'COE_ADMIN',
}

export function normalizeRole(role) {
  if (!role) return null
  const upper = String(role).trim().toUpperCase()
  if (upper === ROLES.SUPER_ADMIN || upper === 'SUPER ADMIN') {
    return ROLES.SUPER_ADMIN
  }
  if (upper === ROLES.SURVEY_ADMIN || upper === 'SURVEY ADMIN') {
    return ROLES.SURVEY_ADMIN
  }
  if (upper === ROLES.COE_ADMIN || upper === 'COE ADMIN') {
    return ROLES.COE_ADMIN
  }
  return upper
}

export function getPermissions(user) {
  const role = normalizeRole(user?.role)
  const isSuperAdmin = role === ROLES.SUPER_ADMIN
  const isSurveyAdmin = role === ROLES.SURVEY_ADMIN
  const isCoeAdmin = role === ROLES.COE_ADMIN
  const userCoeId =
    user?.coeId !== null && user?.coeId !== undefined && user?.coeId !== ''
      ? String(user.coeId)
      : null

  return {
    role,
    isSuperAdmin,
    isSurveyAdmin,
    isCoeAdmin,
    userCoeId,
    defaultRoute: isSuperAdmin ? '/users' : '/dashboard',
    canManageUsers: isSuperAdmin,
    canAccessSurveys: isSurveyAdmin || isCoeAdmin,
    canAssignForms: isSurveyAdmin,
    canSelectAnyCoe: isSurveyAdmin,
    canManageSharedBanks: isSurveyAdmin,
    hasRole(allowedRoles) {
      if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) {
        return true
      }
      return Boolean(role && allowedRoles.includes(role))
    },
  }
}
