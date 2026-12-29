import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import { loginWithEmail } from '../../services/authService'
import './SignInPage.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateCredentials({ email, password }) {
  const errors = {}
  const trimmedEmail = email.trim()

  if (!trimmedEmail) {
    errors.email = 'Email is required'
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Enter a valid email address'
  }

  if (!password) {
    errors.password = 'Password is required'
  }

  return errors
}

/**
 * Sign-in page for NPS Studio with email and password authentication (AUTH-FE-02).
 */
export function SignInPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [lockoutMessage, setLockoutMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleEmailChange = (event) => {
    setEmail(event.target.value)
    if (fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: '' }))
    }
    if (error) setError('')
  }

  const handlePasswordChange = (event) => {
    setPassword(event.target.value)
    if (fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: '' }))
    }
    if (error) setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLockoutMessage('')

    const clientErrors = validateCredentials({ email, password })
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const authResult = await loginWithEmail({
        email: email.trim(),
        password,
      })

      signIn({
        userId: authResult.user?.userId ?? null,
        email: authResult.user?.email ?? email.trim(),
        name: authResult.user?.name ?? email.trim(),
        role: authResult.user?.role ?? null,
        coeId: authResult.user?.coeId ?? null,
        token: authResult.accessToken ?? authResult.token ?? null,
      })
      navigate('/', { replace: true })
    } catch (submitError) {
      const status = submitError?.status
      if (status === 429) {
        setLockoutMessage(
          submitError.message ||
            'Too many failed login attempts. Please wait 15 minutes before trying again.',
        )
      } else if (status === 400 && submitError?.fieldErrors) {
        setFieldErrors({
          email: submitError.fieldErrors.email || '',
          password: submitError.fieldErrors.password || '',
        })
        if (!submitError.fieldErrors.email && !submitError.fieldErrors.password) {
          setError(submitError.message || 'Please check your input and try again.')
        }
      } else if (status === 401) {
        setError(submitError.message || 'Invalid email or password')
      } else {
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Sign in failed. Please try again.',
        )
      }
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

      {lockoutMessage ? (
        <div className="signin-alert signin-alert-lockout" role="alert">
          <span className="signin-alert-title">Account temporarily locked</span>
          <p className="signin-alert-text">{lockoutMessage}</p>
        </div>
      ) : null}

      {error ? (
        <div className="signin-alert signin-alert-error" role="alert">
          <p className="signin-alert-text">{error}</p>
        </div>
      ) : null}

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
            placeholder="admin@nps.example.edu"
            className={`field-input ${fieldErrors.email ? 'field-input-invalid' : ''}`}
            value={email}
            onChange={handleEmailChange}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'signin-email-error' : undefined}
            required
          />
          {fieldErrors.email ? (
            <p id="signin-email-error" className="field-error" role="alert">
              {fieldErrors.email}
            </p>
          ) : null}
        </div>

        <div className="form-field">
          <div className="field-label-row">
            <label className="field-label" htmlFor="signin-password">
              Password
            </label>
            <Link to="/forgot-password" className="auth-inline-link">
              Forgot password?
            </Link>
          </div>
          <div className="password-input-wrap">
            <input
              id="signin-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              className={`field-input password-field-input ${fieldErrors.password ? 'field-input-invalid' : ''}`}
              value={password}
              onChange={handlePasswordChange}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? 'signin-password-error' : undefined
              }
              required
            />
            <button
              type="button"
              className="password-toggle-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              disabled={isSubmitting}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="signin-password-error" className="field-error" role="alert">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          className="signin-button"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <span className="signin-spinner" aria-hidden="true" />
              <span>Signing in...</span>
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
    </AuthLayout>
  )
}
