import { useState, type FormEvent } from 'react';
import type { RegisterPayload } from '../types';
import FormField from './FormField';
import { ArrowRightIcon, EyeIcon, EyeOffIcon } from './Icons';

const MAX_BCRYPT_BYTES = 72;
const textEncoder = new TextEncoder();

export interface RegisterFormProps {
  onSubmit?: (details: RegisterPayload) => Promise<void>;
  onSwitchToLogin?: () => void;
}

// Reusable registration form UI with mode switcher, live bcrypt UTF-8 byte counter,
// and async validation matching the backend schema.
function RegisterForm({ onSubmit, onSwitchToLogin }: RegisterFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordBytes = textEncoder.encode(password).length;

  // Handle form submission: validate fields, call onSubmit, and show errors if signup fails
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password) {
      setError('Name, email, and password are required.');
      return;
    }

    if (trimmedName.length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    // Match the backend's 72 UTF-8 byte bcrypt limit so passwords aren't truncated
    if (passwordBytes > MAX_BCRYPT_BYTES) {
      setError('Password must be at most 72 bytes long.');
      return;
    }

    if (!onSubmit) return;

    setLoading(true);
    try {
      await onSubmit({ name: trimmedName, email: trimmedEmail, password });
    } catch (submitError: unknown) {
      setError(
        submitError instanceof Error && submitError.message
          ? submitError.message
          : 'Could not create account. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="animate-panel-enter w-full max-w-md rounded-3xl border border-white/15 bg-[#070709] p-6 sm:p-8">
      {/* Segmented mode switcher */}
      <div className="grid grid-cols-2 rounded-full border border-white/12 bg-black p-1 font-mono text-xs">
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="cursor-pointer rounded-full py-2 text-center text-zinc-400 transition hover:text-white"
        >
          Log in
        </button>
        <span className="rounded-full bg-[#c8ff2e] py-2 text-center font-semibold text-black">
          Sign up
        </span>
      </div>

      <div className="mt-6 border-b border-white/10 pb-5">
        <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
          Claim your space.
        </h2>
        <p className="mt-1.5 text-sm text-zinc-400">
          Unlock custom short links and real-time click analytics.
        </p>
      </div>

      <form className="mt-6 flex flex-col gap-4" onSubmit={handleSubmit}>
        <FormField
          id="register-name"
          label="Name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError('');
          }}
          disabled={loading}
          required
        />

        <FormField
          id="register-email"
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
          id="register-password"
          label="Password"
          hint={`8+ chars · ${passwordBytes}/72 bytes`}
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="At least 8 characters"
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
          disabled={loading || !name.trim() || !email.trim() || !password}
        >
          <span>{loading ? 'Setting up account...' : 'Create account'}</span>
          {!loading && <ArrowRightIcon className="h-4 w-4" />}
        </button>
      </form>
    </section>
  );
}

export default RegisterForm;
