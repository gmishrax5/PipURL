import { Link, type ErrorComponentProps } from '@tanstack/react-router';
import { ArrowRightIcon } from '../components/Icons';
import { usePageSeo } from '../utils/seo';

// Shown automatically when visiting an unmatched route
export function NotFoundFallback() {
  usePageSeo({
    title: 'Page Not Found — PipURL',
    description: 'The requested PipURL page or short link route could not be found.',
    noIndex: true,
  });

  return (
    <div className="flex flex-1 items-center justify-center">
      <section className="animate-fade-rise glass-bevel w-full max-w-md rounded-2xl border border-white/12 bg-zinc-950/90 p-8 text-center">
        <p className="font-mono text-xs tracking-widest text-zinc-500 uppercase">404</p>
        <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight text-white">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          This short link or route doesn&apos;t exist on PipURL.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-black transition hover:bg-zinc-200"
        >
          Back to home
          <ArrowRightIcon className="h-3.5 w-3.5" />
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
      <section className="animate-fade-rise glass-bevel w-full max-w-md rounded-2xl border border-red-500/25 bg-zinc-950/90 p-8 text-center">
        <p className="font-mono text-xs tracking-widest text-red-400 uppercase">Error</p>
        <h1 className="font-display mt-3 text-2xl font-semibold tracking-tight text-white">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-zinc-400">{message}</p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-black px-5 py-2 text-xs font-medium text-white transition hover:border-white/35"
        >
          Try again
        </button>
      </section>
    </div>
  );
}
