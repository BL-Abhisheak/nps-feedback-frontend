import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { forgotPassword } from '../../services/authService'
import './SignInPage.css'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Request password reset form (AUTH-FE-06).
 */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSuccessMessage('')

    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setFieldError('Email is required')
      return
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFieldError('Enter a valid email address')
      return
    }

    setFieldError('')
    setIsSubmitting(true)

    try {
      const response = await forgotPassword({ email: trimmedEmail })
      setSuccessMessage(
        response?.message ||
          'If an active account exists for this email, a password reset link has been sent.',
      )
    } catch (submitError) {
      if (submitError?.status === 400 && submitError?.fieldErrors?.email) {
        setFieldError(submitError.fieldErrors.email)
      } else {
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Unable to process your request. Please try again.',
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout labelledBy="forgot-heading">
      <div className="signin-brand-wrap">
        <BrandLogo />
      </div>

      <h1 id="forgot-heading" className="signin-heading">
        Forgot password
      </h1>
      <p className="auth-subcopy">
        Enter your admin email address and we&apos;ll send a single-use reset
        link valid for 30 minutes.
      </p>

      {successMessage ? (
        <div className="signin-alert signin-alert-success" role="status">
          <p className="signin-alert-text">{successMessage}</p>
        </div>
      ) : null}

      {error ? (
        <div className="signin-alert signin-alert-error" role="alert">
          <p className="signin-alert-text">{error}</p>
        </div>
      ) : null}

      <form className="signin-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label className="field-label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="admin@nps.example.edu"
            className={`field-input ${fieldError ? 'field-input-invalid' : ''}`}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              if (fieldError) setFieldError('')
              if (error) setError('')
            }}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldError)}
            aria-describedby={fieldError ? 'forgot-email-error' : undefined}
            required
          />
          {fieldError ? (
            <p id="forgot-email-error" className="field-error" role="alert">
              {fieldError}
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
              <span>Sending reset link...</span>
            </>
          ) : (
            'Send reset link'
          )}
        </button>
      </form>

      <div className="auth-footer-links">
        <Link to="/signin" className="auth-inline-link">
          Back to sign in
        </Link>
      </div>
    </AuthLayout>
  )
}
