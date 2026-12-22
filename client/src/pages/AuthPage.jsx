import { useState } from 'react'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { loginUser, registerUser } from '../api/user.api.js'
import LoginForm from '../components/LoginForm.jsx'
import RegisterForm from '../components/RegisterForm.jsx'

// Authentication page that switches between Login and Register forms.
// After registering, users return to Login; after login succeeds, refresh auth context
// and redirect to ?redirect=... (for example /dashboard) or /.
function AuthPage() {
  const navigate = useNavigate()
  const router = useRouter()
  const { redirect: redirectTo } = useSearch({ from: '/auth' })
  const [showRegister, setShowRegister] = useState(false)
  const [notice, setNotice] = useState('')

  // Submit login credentials to the backend; on success, refresh user context and redirect
  async function handleLogin(credentials) {
    setNotice('')
    await loginUser(credentials)
    await router.invalidate()
    // authRoute.beforeLoad usually handles the redirect during invalidate();
    // navigate explicitly only if we are still on /auth.
    if (router.state.location.pathname === '/auth') {
      await navigate({ to: redirectTo || '/' })
    }
  }

  // Register a new account, then switch back to the Login form with a success message
  async function handleRegister(details) {
    await registerUser(details)
    setNotice('Account created! Please log in to continue.')
    setShowRegister(false)
  }

  return showRegister ? (
    <RegisterForm
      onSubmit={handleRegister}
      onSwitchToLogin={() => {
        setNotice('')
        setShowRegister(false)
      }}
    />
  ) : (
    <LoginForm
      onSubmit={handleLogin}
      notice={notice}
      onSwitchToRegister={() => {
        setNotice('')
        setShowRegister(true)
      }}
    />
  )
}

export default AuthPage
