import { useState } from 'react'
import { loginWithEmail } from '../services/authService'
import './SignInPage.css'

/**
 * Sign-in page for NPS Studio with email/password authentication.
 */
export function SignInPage({ onSignIn }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Please enter your email address.')
      return
    }

    if (!password) {
      setError('Please enter your password.')
      return
    }

    setError('')
    setIsSubmitting(true)

    try {
      const authResult = await loginWithEmail({
        email: trimmedEmail,
        password,
      })

      onSignIn?.({
        email: authResult.user?.email ?? authResult.email ?? trimmedEmail,
        name: authResult.user?.name ?? authResult.name ?? trimmedEmail,
        roleLabel:
          authResult.user?.role ?? authResult.role ?? 'Authenticated User',
        token: authResult.token ?? authResult.accessToken ?? null,
      })
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Sign in failed. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="signin-page">
      <section className="signin-card" aria-labelledby="signin-heading">
        <header className="brand-header">
          <div className="brand-badge" aria-hidden="true">
            NPS
          </div>
          <div className="brand-copy">
            <span className="brand-title">NPS Studio</span>
            <span className="brand-subtitle">Session feedback for CoE labs</span>
          </div>
        </header>

        <h1 id="signin-heading" className="signin-heading">
          Sign in
        </h1>

        <form className="signin-form" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label className="field-label" htmlFor="signin-email">
              Email
            </label>
            <input
              id="signin-email"
              name="email"
              type="email"
              autoComplete="email"
              className="field-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="form-field">
            <label className="field-label" htmlFor="signin-password">
              Password
            </label>
            <input
              id="signin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="field-input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              disabled={isSubmitting}
              required
            />
          </div>

          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="signin-button"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
