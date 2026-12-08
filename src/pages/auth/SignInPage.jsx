import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BrandLogo } from '../../components/common/BrandLogo'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import './SignInPage.css'

/**
 * Sign-in page for NPS Studio.
 * Temporarily bypasses backend authentication and accepts any dummy credentials.
 */
export function SignInPage() {
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event) => {
    event.preventDefault()

    const trimmedUsername = username.trim()
    const displayName = trimmedUsername
      ? trimmedUsername.includes('@')
        ? trimmedUsername.split('@')[0]
        : trimmedUsername
      : 'Ajit'

    setError('')
    signIn({
      email: trimmedUsername || 'ajit@bridgelabz.com',
      name: displayName,
      roleLabel: 'Super Admin',
    })
    navigate('/question-banks', { replace: true })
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
            Username or email
          </label>
          <input
            id="signin-email"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="Enter any dummy username or email"
            className="field-input"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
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
            placeholder="Enter any dummy password"
            className="field-input"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <button type="submit" className="signin-button">
          Sign in
        </button>
      </form>
    </AuthLayout>
  )
}
