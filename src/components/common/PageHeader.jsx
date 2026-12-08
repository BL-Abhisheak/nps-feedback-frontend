import './PageHeader.css'

/**
 * Consistent top header bar for authenticated admin pages.
 */
export function PageHeader({ title, subtitle, actions = null }) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        <h1 className="page-header-title">{title}</h1>
        {subtitle ? <p className="page-header-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-header-actions">{actions}</div> : null}
    </header>
  )
}
