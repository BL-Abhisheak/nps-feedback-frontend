export const ADMIN_NAV_GROUPS = [
  {
    id: 'run',
    label: 'RUN',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        to: '/dashboard',
        end: true,
        icon: 'dashboard',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
      {
        id: 'survey-forms',
        label: 'Survey forms',
        to: '/survey-forms',
        icon: 'forms',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
    ],
  },
  {
    id: 'analyse',
    label: 'ANALYSE',
    items: [
      {
        id: 'reports',
        label: 'Reports',
        to: '/reports',
        icon: 'reports',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
      {
        id: 'compare-waves',
        label: 'Compare waves',
        to: '/compare-waves',
        icon: 'compare',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
    ],
  },
  {
    id: 'setup',
    label: 'SET UP',
    items: [
      {
        id: 'question-banks',
        label: 'Question banks',
        to: '/question-banks',
        icon: 'banks',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
      {
        id: 'users',
        label: 'Users',
        to: '/users',
        icon: 'users',
        allowedRoles: ['SUPER_ADMIN'],
      },
    ],
  },
  {
    id: 'learner',
    label: 'LEARNER',
    items: [
      {
        id: 'respond',
        label: 'Learner form',
        to: '/respond',
        icon: 'respond',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
    ],
  },
  {
    id: 'data',
    label: 'DATA',
    items: [
      {
        id: 'master-data',
        label: 'Master data',
        to: '/master-data',
        icon: 'master',
        allowedRoles: ['SURVEY_ADMIN', 'COE_ADMIN'],
      },
    ],
  },
]

export const ADMIN_SECTION_PLACEHOLDERS = []
