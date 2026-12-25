import { Link, type ErrorComponentProps } from '@tanstack/react-router';
import { ArrowRightIcon } from '../components/Icons';

// Shown automatically when the user visits a URL that matches no route
export function NotFoundFallback() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <section className="animate-panel-enter w-full max-w-md rounded-3xl border border-white/15 bg-[#070709] p-8 text-center">
        <span className="inline-block rounded-full border border-white/12 bg-black px-3.5 py-1 font-mono text-[11px] uppercase tracking-widest text-zinc-400">
          404 // Lost in the void
        </span>
        <h1 className="font-display mt-4 text-4xl font-extrabold tracking-tight text-white">
          Wrong turn.
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          This short link or route doesn&apos;t exist on PipURL.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#c8ff2e] px-6 py-2.5 text-sm font-bold text-black transition hover:bg-[#d8ff66]"
        >
          Back home
          <ArrowRightIcon className="h-4 w-4" />
        </Link>
      </section>
    </div>
  );
}

// Shown automatically when a route throws an unexpected runtime error
export function ErrorFallback({ error, reset }: ErrorComponentProps) {
  const message =
    error instanceof Error && error.message ? error.message : 'An unexpected error occurred.';

  return (
    <div className="flex flex-1 items-center justify-center">
      <section className="animate-panel-enter w-full max-w-md rounded-3xl border border-red-500/30 bg-[#070709] p-8 text-center">
        <span className="inline-block rounded-full border border-red-500/30 bg-red-500/10 px-3.5 py-1 font-mono text-[11px] uppercase tracking-widest text-red-400">
          Glitch Detected
        </span>
        <h1 className="font-display mt-4 text-2xl font-bold tracking-tight text-white">
          Something broke
        </h1>
        <p className="mt-2 text-sm text-zinc-400">{message}</p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-black px-6 py-2.5 text-sm font-medium text-white transition hover:border-white/35"
        >
          Try again
        </button>
      </section>
    </div>
  );
}
