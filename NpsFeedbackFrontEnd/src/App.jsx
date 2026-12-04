import { useState } from 'react'
import { SignInPage } from './pages/SignInPage'
import './App.css'

function App() {
  const [currentUser, setCurrentUser] = useState(null)

  const handleSignIn = (user) => {
    if (user.token) {
      localStorage.setItem('nps_auth_token', user.token)
    }
    setCurrentUser(user)
  }

  const handleSignOut = () => {
    localStorage.removeItem('nps_auth_token')
    setCurrentUser(null)
  }

  if (!currentUser) {
    return <SignInPage onSignIn={handleSignIn} />
  }

  return (
    <main className="signed-in-shell">
      <section className="signed-in-card" aria-label="Signed in session">
        <h1 className="signed-in-title">Welcome, {currentUser.name}</h1>
        <p className="signed-in-meta">
          Signed in as <strong>{currentUser.email}</strong> ({currentUser.roleLabel})
        </p>
        <button
          type="button"
          className="signout-button"
          onClick={handleSignOut}
        >
          Sign out
        </button>
      </section>
    </main>
  )
}

export default App
