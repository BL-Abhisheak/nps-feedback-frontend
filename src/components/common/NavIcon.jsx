const ICON_PATHS = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  forms: (
    <>
      <path d="M21 3L10 14" />
      <path d="M21 3L14 21L10 14L3 10L21 3Z" />
    </>
  ),
  reports: (
    <>
      <path d="M4 20V14" />
      <path d="M10 20V6" />
      <path d="M16 20V10" />
      <path d="M21 20H3" />
    </>
  ),
  compare: (
    <>
      <path d="M7 4V20" />
      <path d="M17 4V20" />
      <path d="M3 8H11" />
      <path d="M13 16H21" />
    </>
  ),
  banks: (
    <>
      <rect x="4" y="4" width="16" height="5" rx="1.2" />
      <rect x="4" y="11" width="16" height="5" rx="1.2" />
      <path d="M4 19H20" />
    </>
  ),
  menu: (
    <>
      <path d="M4 7H20" />
      <path d="M4 12H20" />
      <path d="M4 17H20" />
    </>
  ),
  close: (
    <>
      <path d="M6 6L18 18" />
      <path d="M18 6L6 18" />
    </>
  ),
  signout: (
    <>
      <path d="M9 21H5C3.9 21 3 20.1 3 19V5C3 3.9 3.9 3 5 3H9" />
      <path d="M16 17L21 12L16 7" />
      <path d="M21 12H9" />
    </>
  ),
}

/**
 * Renders a compact 16px stroke icon by key name.
 */
export function NavIcon({ name, className = '' }) {
  const paths = ICON_PATHS[name]
  if (!paths) {
    return null
  }

  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths}
    </svg>
  )
}
