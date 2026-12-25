import { useState, type FormEvent } from 'react';
import type { LoginCredentials } from '../types';
import FormField from './FormField';
import { ArrowRightIcon, EyeIcon, EyeOffIcon } from './Icons';

export interface LoginFormProps {
  onSubmit?: (credentials: LoginCredentials) => Promise<void>;
  onSwitchToRegister?: () => void;
  notice?: string;
}

// Reusable login form UI with mode switcher, password visibility toggle,
// and async validation synced with the backend auth API.
function LoginForm({ onSubmit, onSwitchToRegister, notice }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <section className="animate-panel-enter w-full max-w-md rounded-3xl border border-white/15 bg-[#070709] p-6 sm:p-8">
      {/* Segmented mode switcher */}
      <div className="grid grid-cols-2 rounded-full border border-white/12 bg-black p-1 font-mono text-xs">
        <span className="rounded-full bg-[#c8ff2e] py-2 text-center font-semibold text-black">
          Log in
        </span>
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="cursor-pointer rounded-full py-2 text-center text-zinc-400 transition hover:text-white"
        >
          Sign up
        </button>
      </div>

      <div className="mt-6 border-b border-white/10 pb-5">
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
          Welcome back.
        </h2>
        <p className="mt-1.5 text-sm text-zinc-400">
          Jump back in to manage your custom slugs &amp; click stats.
        </p>
      </div>

      <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
        {/* Show success feedback (for example, right after registering) */}
        {notice && (
          <p
            className="rounded-2xl border border-[#c8ff2e]/35 bg-[#c8ff2e]/10 px-4 py-2.5 text-sm text-[#c8ff2e]"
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
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            if (error) setError('');
          }}
          disabled={loading}
          required
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="cursor-pointer rounded-md p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-zinc-200"
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          }
        />

        {error && (
          <p
            className="rounded-2xl border border-red-500/30 bg-red-950/40 px-4 py-2.5 text-sm text-red-300"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          className="mt-2 inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#c8ff2e] px-5 py-3 text-sm font-bold text-black transition hover:bg-[#d8ff66] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
          type="submit"
          disabled={loading || !email.trim() || !password}
        >
          <span>{loading ? 'Signing you in...' : 'Sign in'}</span>
          {!loading && <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>
    </section>
  );
}

export default LoginForm;
