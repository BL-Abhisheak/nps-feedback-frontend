import { PageHeader } from '../../components/common/PageHeader'
import './SectionPlaceholderPage.css'

/**
 * Shared placeholder view for admin navigation routes before module screens land.
 */
export function SectionPlaceholderPage({ section }) {
  return (
    <>
      <PageHeader title={section.title} subtitle={section.subtitle} />

      <section className="section-placeholder-card" aria-label={section.title}>
        <span className="section-placeholder-badge">{section.group}</span>
        <h2 className="section-placeholder-heading">{section.emptyTitle}</h2>
        <p className="section-placeholder-description">
          {section.emptyDescription}
        </p>
      </section>
    </>
  )
}
