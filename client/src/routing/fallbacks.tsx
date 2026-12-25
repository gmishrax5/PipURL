import { Link, type ErrorComponentProps } from '@tanstack/react-router';

// Shown automatically when the user visits a URL that matches no route
export function NotFoundFallback() {
  return (
    <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-3xl font-bold text-gray-900">404</h1>
      <p className="mt-2 text-sm text-gray-600">The page you are looking for does not exist.</p>
      <Link
        to="/"
        className="mt-4 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        Go back Home
      </Link>
    </section>
  );
}

// Shown automatically when a route throws an unexpected runtime error
export function ErrorFallback({ error, reset }: ErrorComponentProps) {
  const message =
    error instanceof Error && error.message ? error.message : 'An unexpected error occurred.';

  return (
    <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-xl font-bold text-red-600">Something went wrong</h1>
      <p className="mt-2 text-sm text-gray-600">{message}</p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-4 cursor-pointer rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        Try again
      </button>
    </section>
  );
}
