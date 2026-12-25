import { useState } from 'react';
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router';
import LoginForm from '../components/LoginForm';
import RegisterForm from '../components/RegisterForm';
import { useLoginMutation, useRegisterMutation } from '../queries/auth.queries';
import type { LoginCredentials, RegisterPayload } from '../types';
import { usePageSeo } from '../utils/seo';

// Centered auth flow switching cleanly between sign-in and account creation.
function AuthPage() {
  usePageSeo({
    title: 'Sign In — PipURL',
    description:
      'Sign in or create a PipURL account to claim custom slugs and view click telemetry.',
    path: '/auth',
    noIndex: true,
  });

  const navigate = useNavigate();
  const router = useRouter();
  const { redirect: redirectTo } = useSearch({ from: '/auth' });
  const loginMutation = useLoginMutation();
  const registerMutation = useRegisterMutation();
  const [showRegister, setShowRegister] = useState(false);
  const [notice, setNotice] = useState('');

  // Validate credentials via mutation, sync router context, and redirect
  async function handleLogin(credentials: LoginCredentials) {
    setNotice('');
    await loginMutation.mutateAsync(credentials);
    await router.invalidate();
    if (router.state.location.pathname === '/auth') {
      await navigate({ to: redirectTo ?? '/' });
    }
  }

  // Register a new account via mutation, then switch back to Login with a notice
  async function handleRegister(details: RegisterPayload) {
    await registerMutation.mutateAsync(details);
    setNotice('Account created. Sign in to continue.');
    setShowRegister(false);
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center py-4">
      {showRegister ? (
        <RegisterForm
          onSubmit={handleRegister}
          onSwitchToLogin={() => {
            setNotice('');
            setShowRegister(false);
          }}
        />
      ) : (
        <LoginForm
          onSubmit={handleLogin}
          notice={notice}
          onSwitchToRegister={() => {
            setNotice('');
            setShowRegister(true);
          }}
        />
      )}
    </div>
  );
}

export default AuthPage;
