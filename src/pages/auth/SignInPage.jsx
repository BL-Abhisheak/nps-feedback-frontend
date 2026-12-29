import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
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

const FEATURE_ITEMS = [
  {
    id: 'feedback',
    label: 'Collect Session Feedback',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19h16" />
        <path d="M7 15v-4" />
        <path d="M12 15V7" />
        <path d="M17 15v-6" />
      </svg>
    ),
  },
  {
    id: 'analytics',
    label: 'Track & Analyze NPS',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 12A9 9 0 1 1 12 3v9z" />
        <path d="M15.5 3.7A9 9 0 0 1 20.3 8.5H15.5z" />
      </svg>
    ),
  },
  {
    id: 'experience',
    label: 'Improve Learning Experience',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
]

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
    <main className="signin-page">
      <div className="signin-backdrop" aria-hidden="true">
        <div className="signin-backdrop-teal" />
        <svg
          className="signin-wave-divider"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
        >
          <path
            d="M540,0 C420,210 660,420 510,660 C430,790 280,855 180,900 L1440,900 L1440,0 Z"
            fill="#f7fbfb"
          />
          <path
            d="M610,0 C485,225 715,445 555,685 C475,805 320,865 215,900 L180,900 C280,855 430,790 510,660 C660,420 420,210 540,0 Z"
            fill="rgba(167, 232, 230, 0.42)"
          />
          <path
            d="M1140,0 C1230,115 1350,155 1440,145 L1440,0 Z"
            fill="rgba(130, 214, 214, 0.35)"
          />
          <path
            d="M1060,900 C1190,825 1330,735 1440,650 L1440,900 Z"
            fill="rgba(130, 214, 214, 0.32)"
          />
        </svg>
      </div>

      <div className="signin-shell">
        <aside className="signin-showcase" aria-label="NPS Studio overview">
          <h2 className="signin-showcase-title">NPS Studio</h2>
          <p className="signin-showcase-subtitle">Session Feedback for CoE Labs</p>
          <span className="signin-showcase-accent" aria-hidden="true" />

          <ul className="signin-feature-list">
            {FEATURE_ITEMS.map((item) => (
              <li key={item.id} className="signin-feature-item">
                <span className="signin-feature-icon">{item.icon}</span>
                <span className="signin-feature-label">{item.label}</span>
              </li>
            ))}
          </ul>
        </aside>

        <section className="signin-card" aria-labelledby="signin-heading">
          <div className="signin-brand-wrap signin-brand-wrap--centered">
            <BrandLogo subtitle="Session Feedback for CoE Labs" />
          </div>

          <header className="signin-header">
            <h1 id="signin-heading" className="signin-heading signin-heading--centered">
              Sign In
            </h1>
            <p className="signin-subtitle">
              Access your account to manage session feedback
            </p>
          </header>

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
              <label className="field-label field-label--with-icon" htmlFor="signin-email">
                <svg
                  className="field-label-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                <span>Email</span>
              </label>
              <input
                id="signin-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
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
                <label className="field-label field-label--with-icon" htmlFor="signin-password">
                  <svg
                    className="field-label-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="4" y="11" width="16" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                  <span>Password</span>
                </label>
                <Link to="/forgot-password" className="auth-inline-link">
                  Forgot Password?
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
                  className="password-toggle-btn password-toggle-btn--with-icon"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={isSubmitting}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <svg
                    className="password-toggle-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {showPassword ? (
                      <>
                        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-7 0-11-8-11-8a21.77 21.77 0 0 1 5.06-5.94" />
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a21.8 21.8 0 0 1-2.16 3.19" />
                        <path d="M1 1l22 22" />
                      </>
                    ) : (
                      <>
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </svg>
                  <span>{showPassword ? 'Hide' : 'Show'}</span>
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
              className="signin-button signin-button--elevated"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <span className="signin-spinner" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <svg
                    className="signin-button-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
