import { useState, type FormEvent } from 'react';
import type { LoginCredentials } from '../types';
import FormField from './FormField';

export interface LoginFormProps {
  onSubmit?: (credentials: LoginCredentials) => Promise<void>;
  onSwitchToRegister?: () => void;
  notice?: string;
}

// Reusable login form UI that collects email and password,
// validates non-empty input, and calls the parent's async onSubmit handler.
function LoginForm({ onSubmit, onSwitchToRegister, notice }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Handle form submission: validate fields, call onSubmit, and show errors if login fails
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Email and password are required.');
      return;
    }

    if (!onSubmit) return;

    setLoading(true);
    try {
      await onSubmit({ email: trimmedEmail, password });
    } catch (submitError: unknown) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Could not log in. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="text-center text-2xl font-bold text-gray-900">Log in</h2>
      <p className="mt-1 text-center text-sm text-gray-500">Sign in to your PipURL account</p>

      <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
        {/* Show success feedback (for example, right after registering) */}
        {notice && (
          <p
            className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700"
            role="status"
          >
            {notice}
          </p>
        )}

        <FormField
          id="login-email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (error) setError('');
          }}
          disabled={loading}
          required
        />

        <FormField
          id="login-password"
          label="Password"
          type="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError('');
          }}
          disabled={loading}
          required
        />

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}

        <button
          className="cursor-pointer rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          type="submit"
          disabled={loading || !email.trim() || !password}
        >
          {loading ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      {/* Switch link for users who need to create a new account */}
      <p className="mt-4 text-center text-sm text-gray-600">
        Don&apos;t have an account?{' '}
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="cursor-pointer font-medium text-blue-600 hover:text-blue-700 hover:underline"
        >
          Register
        </button>
      </p>
    </section>
  );
}

export default LoginForm;
