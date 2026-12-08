import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { IS_DEV_AUTH_BYPASS } from '../../config/env'
import { useAuth } from '../../hooks/useAuth'
import { loginWithEmail } from '../../services/authService'
import './SignInPage.css'

/**
 * Sign-in page for NPS Studio with email and password authentication.
 */
export function SignInPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()

    const trimmedEmail = email.trim()
    if (IS_DEV_AUTH_BYPASS) {
      setError('')
      signIn({
        email: trimmedEmail || 'ajit@bridgelabz.com',
        name: 'Ajit',
        roleLabel: 'Super Admin',
      })
      navigate('/', { replace: true })
      return
    }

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

      signIn({
        email: authResult.user?.email ?? authResult.email ?? trimmedEmail,
        name: authResult.user?.name ?? authResult.name ?? trimmedEmail,
        roleLabel:
          authResult.user?.role ?? authResult.role ?? 'Authenticated User',
        token: authResult.token ?? authResult.accessToken ?? null,
      })
      navigate('/', { replace: true })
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
    <AuthLayout labelledBy="signin-heading">
      <div className="signin-brand-wrap">
        <BrandLogo />
      </div>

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
    </AuthLayout>
  )
}
