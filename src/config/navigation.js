export const ADMIN_NAV_GROUPS = [
  {
    id: 'run',
    label: 'RUN',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        to: '/',
        end: true,
        icon: 'dashboard',
      },
      {
        id: 'survey-forms',
        label: 'Survey forms',
        to: '/survey-forms',
        icon: 'forms',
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
      },
      {
        id: 'compare-waves',
        label: 'Compare waves',
        to: '/compare-waves',
        icon: 'compare',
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
      },
    ],
  },
]

export const ADMIN_SECTION_PLACEHOLDERS = [
  {
    id: 'reports',
    path: '/reports',
    group: 'Analyse',
    title: 'Reports',
    subtitle: 'Review wave-level and lab-level NPS scores and response breakdowns.',
    emptyTitle: 'Reports module is ready to connect',
    emptyDescription:
      'CoE and lab response analytics, promoter/detractor splits, and exports will live here.',
  },
  {
    id: 'compare-waves',
    path: '/compare-waves',
    group: 'Analyse',
    title: 'Compare waves',
    subtitle: 'Track NPS shifts and question-by-question changes across survey waves.',
    emptyTitle: 'Wave comparison is ready to connect',
    emptyDescription:
      'Cross-wave trend charts and question comparison tables will live here.',
  },
  {
    id: 'question-banks',
    path: '/question-banks',
    group: 'Set up',
    title: 'Question banks',
    subtitle: 'Manage shared and CoE-specific reusable questions for survey forms.',
    emptyTitle: 'Question banks module is ready to connect',
    emptyDescription:
      'Bank management, question type editor, and CSV/JSON bulk import will live here.',
  },
]
