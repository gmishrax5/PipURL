import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { login } from '../../store/slice/authSlice.js'
import { loginUser, registerUser } from '../api/user.api.js'
import LoginForm from '../components/LoginForm.jsx'
import RegisterForm from '../components/RegisterForm.jsx'

// Authentication page that switches between Login and Register forms.
function AuthPage() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const router = useRouter()
  const { redirect: redirectTo } = useSearch({ from: '/auth' })
  const [showRegister, setShowRegister] = useState(false)
  const [notice, setNotice] = useState('')

  // Validate credentials, save user in Redux, refresh router context, and redirect
  async function handleLogin(credentials) {
    setNotice('')
    const data = await loginUser(credentials)
    dispatch(login(data.user))

    await router.invalidate()
    if (router.state.location.pathname === '/auth') {
      await navigate({ to: redirectTo || '/' })
    }
  }

  // Register a new account, then switch back to Login with a confirmation message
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
