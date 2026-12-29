import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { resetPassword } from '../../services/authService'
import './SignInPage.css'

/**
 * Set-new-password form using the one-time token from the reset link (AUTH-FE-06).
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = (searchParams.get('token') || '').trim()

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    const errors = {}
    if (!newPassword) {
      errors.newPassword = 'New password is required'
    } else if (newPassword.length < 8 || newPassword.length > 100) {
      errors.newPassword = 'Password must be between 8 and 100 characters'
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password'
    } else if (confirmPassword !== newPassword) {
      errors.confirmPassword = 'Passwords do not match'
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }

    setFieldErrors({})
    setIsSubmitting(true)

    try {
      const response = await resetPassword({ token, newPassword })
      setSuccessMessage(
        response?.message || 'Password has been reset successfully.',
      )
      setNewPassword('')
      setConfirmPassword('')
    } catch (submitError) {
      if (submitError?.status === 400 && submitError?.fieldErrors) {
        setFieldErrors({
          newPassword: submitError.fieldErrors.newPassword || '',
        })
        if (!submitError.fieldErrors.newPassword) {
          setError(
            submitError.message ||
              'Reset token is invalid or has expired. Please request a new link.',
          )
        }
      } else {
        setError(
          submitError instanceof Error
            ? submitError.message
            : 'Unable to reset password. Please try again.',
        )
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout labelledBy="reset-heading">
      <div className="signin-brand-wrap">
        <BrandLogo />
      </div>

      <h1 id="reset-heading" className="signin-heading">
        Reset password
      </h1>

      {!token ? (
        <>
          <div className="signin-alert signin-alert-error" role="alert">
            <p className="signin-alert-text">
              Missing password reset token. Please use the link from your email
              or request a new reset link.
            </p>
          </div>
          <div className="auth-footer-links">
            <Link to="/forgot-password" className="auth-inline-link">
              Request new reset link
            </Link>
            <Link to="/signin" className="auth-inline-link">
              Back to sign in
            </Link>
          </div>
        </>
      ) : successMessage ? (
        <>
          <div className="signin-alert signin-alert-success" role="status">
            <p className="signin-alert-text">{successMessage}</p>
          </div>
          <Link
            to="/signin"
            className="signin-button"
            style={{ textDecoration: 'none' }}
          >
            Sign in with new password
          </Link>
        </>
      ) : (
        <>
          <p className="auth-subcopy">
            Choose a new password (8–100 characters) for your admin account.
          </p>

          {error ? (
            <div className="signin-alert signin-alert-error" role="alert">
              <p className="signin-alert-text">{error}</p>
            </div>
          ) : null}

          <form className="signin-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label className="field-label" htmlFor="reset-new-password">
                New password
              </label>
              <div className="password-input-wrap">
                <input
                  id="reset-new-password"
                  name="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  className={`field-input password-field-input ${fieldErrors.newPassword ? 'field-input-invalid' : ''}`}
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value)
                    if (fieldErrors.newPassword) {
                      setFieldErrors((prev) => ({ ...prev, newPassword: '' }))
                    }
                    if (error) setError('')
                  }}
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.newPassword)}
                  aria-describedby={
                    fieldErrors.newPassword ? 'reset-password-error' : undefined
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
              {fieldErrors.newPassword ? (
                <p id="reset-password-error" className="field-error" role="alert">
                  {fieldErrors.newPassword}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label className="field-label" htmlFor="reset-confirm-password">
                Confirm new password
              </label>
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter new password"
                className={`field-input ${fieldErrors.confirmPassword ? 'field-input-invalid' : ''}`}
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value)
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: '',
                    }))
                  }
                  if (error) setError('')
                }}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                aria-describedby={
                  fieldErrors.confirmPassword
                    ? 'reset-confirm-error'
                    : undefined
                }
                required
              />
              {fieldErrors.confirmPassword ? (
                <p id="reset-confirm-error" className="field-error" role="alert">
                  {fieldErrors.confirmPassword}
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
                  <span>Resetting password...</span>
                </>
              ) : (
                'Reset password'
              )}
            </button>
          </form>

          <div className="auth-footer-links">
            <Link to="/forgot-password" className="auth-inline-link">
              Request new reset link
            </Link>
            <Link to="/signin" className="auth-inline-link">
              Back to sign in
            </Link>
          </div>
        </>
      )}
    </AuthLayout>
  )
}
