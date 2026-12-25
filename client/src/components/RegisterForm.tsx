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

// Refined obsidian registration card preserving 72 UTF-8 byte bcrypt validation.
function RegisterForm({ onSubmit, onSwitchToLogin }: RegisterFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordBytes = textEncoder.encode(password).length;
  const byteRatio = Math.min(100, Math.round((passwordBytes / MAX_BCRYPT_BYTES) * 100));
  const overByteLimit = passwordBytes > MAX_BCRYPT_BYTES;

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
    if (overByteLimit) {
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
    <section className="animate-fade-rise glass-bevel w-full max-w-[420px] rounded-2xl border border-white/12 bg-zinc-950/95 p-6 sm:p-8">
      <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-black p-1 text-xs font-medium">
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="cursor-pointer rounded-lg py-2 text-center text-zinc-500 transition hover:text-zinc-200"
        >
          Sign in
        </button>
        <span className="rounded-lg bg-white/12 py-2 text-center text-white">Create account</span>
      </div>

      <div className="mt-6 border-b border-white/8 pb-5">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
          Create your account
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-zinc-400">
          Claim custom <code className="font-mono text-zinc-200">pipurl/</code> slugs and view live
          analytics.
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

        <div className="flex flex-col gap-1.5">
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
                className="cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/8 hover:text-zinc-200"
              >
                {showPassword ? (
                  <EyeOffIcon className="h-4 w-4" />
                ) : (
                  <EyeIcon className="h-4 w-4" />
                )}
              </button>
            }
          />

          <div className="h-1 w-full overflow-hidden rounded-full bg-white/8">
            <div
              className={`h-full rounded-full transition-all duration-200 ${
                overByteLimit ? 'bg-red-500' : 'bg-[#a3e635]'
              }`}
              style={{ width: `${byteRatio}%` }}
            />
          </div>
        </div>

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
          disabled={loading || !name.trim() || !email.trim() || !password}
        >
          <span>{loading ? 'Creating account...' : 'Create account'}</span>
          {!loading && <ArrowRightIcon className="h-3.5 w-3.5" />}
        </button>
      </form>
    </section>
  );
}

export default RegisterForm;
