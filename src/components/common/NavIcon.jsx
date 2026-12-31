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
  edit: (
    <>
      <path d="M12 20H21" />
      <path d="M16.5 3.5A2.12 2.12 0 0 1 19.5 6.5L7 19L3 20L4 16L16.5 3.5Z" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7A4 4 0 0 1 16 7V11" />
    </>
  ),
  archive: (
    <>
      <rect x="3" y="4" width="18" height="4" rx="1" />
      <path d="M5 8V19A2 2 0 0 0 7 21H17A2 2 0 0 0 19 19V8" />
      <path d="M10 12H14" />
    </>
  ),
  restore: (
    <>
      <path d="M3 12A9 9 0 1 0 6 5.3L3 8" />
      <path d="M3 3V8H8" />
    </>
  ),
  trash: (
    <>
      <path d="M3 6H21" />
      <path d="M8 6V4A1 1 0 0 1 9 3H15A1 1 0 0 1 16 4V6" />
      <path d="M19 6L18 19A2 2 0 0 1 16 21H8A2 2 0 0 1 6 19L5 6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21L16.65 16.65" />
    </>
  ),
  upload: (
    <>
      <path d="M21 15V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V15" />
      <path d="M17 8L12 3L7 8" />
      <path d="M12 3V15" />
    </>
  ),
  download: (
    <>
      <path d="M21 15V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V15" />
      <path d="M7 10L12 15L17 10" />
      <path d="M12 15V3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12S5.5 5 12 5S22 12 22 12S18.5 19 12 19S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  users: (
    <>
      <path d="M16 21V19A4 4 0 0 0 12 15H6A4 4 0 0 0 2 19V21" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21V19A4 4 0 0 0 19 15.13" />
      <path d="M16 3.13A4 4 0 0 1 16 10.87" />
    </>
  ),
  respond: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M9 8H15" />
      <path d="M9 12H15" />
      <path d="M9 16H13" />
    </>
  ),
  master: (
    <>
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5V19C4 20.66 7.58 22 12 22S20 20.66 20 19V5" />
      <path d="M4 12C4 13.66 7.58 15 12 15S20 13.66 20 12" />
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
