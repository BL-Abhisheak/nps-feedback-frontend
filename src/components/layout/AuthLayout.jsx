import './AuthLayout.css'

/**
 * Centered card shell for authentication pages.
 */
export function AuthLayout({ children, labelledBy }) {
  return (
    <main className="auth-layout">
      <section className="auth-card" aria-labelledby={labelledBy}>
        {children}
      </section>
    </main>
  )
}
