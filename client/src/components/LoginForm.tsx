import { useState, type FormEvent } from 'react';
import type { LoginCredentials } from '../types';
import FormField from './FormField';
import { ArrowRightIcon, EyeIcon, EyeOffIcon } from './Icons';

export interface LoginFormProps {
  onSubmit?: (credentials: LoginCredentials) => Promise<void>;
  onSwitchToRegister?: () => void;
  notice?: string;
}

// Refined obsidian sign-in panel preserving server credential validation & notice states.
function LoginForm({ onSubmit, onSwitchToRegister, notice }: LoginFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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
    <section className="animate-fade-rise glass-bevel w-full max-w-[420px] rounded-2xl border border-white/12 bg-zinc-950/95 p-6 sm:p-8">
      <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black p-1 text-xs font-medium">
        <span className="rounded-lg bg-white/12 py-2 text-center text-white">Sign in</span>
        <button
          type="button"
          onClick={onSwitchToRegister}
          className="cursor-pointer rounded-lg py-2 text-center text-zinc-500 transition hover:text-zinc-200"
        >
          Create account
        </button>
      </div>

      <div className="mt-6 border-b border-white/8 pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          Welcome back
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Sign in to manage your custom slugs and track click performance.
        </p>
      </div>

      <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
        {notice && (
          <p
            className="rounded-xl border border-[#a3e635]/30 bg-[#a3e635]/10 px-3.5 py-2.5 text-xs text-[#a3e635]"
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
              className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/8 hover:text-zinc-200"
            >
              {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
            </button>
          }
        />

        {error && (
          <p
            className="rounded-xl border border-red-500/30 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-300"
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          className="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-[0_1px_16px_rgba(255,255,255,0.16)] transition hover:bg-zinc-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-zinc-500 disabled:shadow-none"
          type="submit"
          disabled={loading || !email.trim() || !password}
        >
          <span>{loading ? 'Signing in...' : 'Sign in'}</span>
          {!loading && <ArrowRightIcon className="h-3.5 w-3.5" />}
        </button>
      </form>
    </section>
  );
}

export default LoginForm;
