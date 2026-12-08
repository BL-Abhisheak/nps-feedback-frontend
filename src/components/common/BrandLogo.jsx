import './BrandLogo.css'

/**
 * Displays the NPS Studio brand badge and title block.
 */
export function BrandLogo({
  subtitle = 'Session feedback for CoE labs',
  compact = false,
}) {
  return (
    <header className={compact ? 'brand-header brand-header--compact' : 'brand-header'}>
      <div className="brand-badge" aria-hidden="true">
        NPS
      </div>
      <div className="brand-copy">
        <span className="brand-title">NPS Studio</span>
        {subtitle ? <span className="brand-subtitle">{subtitle}</span> : null}
      </div>
    </header>
  )
}
