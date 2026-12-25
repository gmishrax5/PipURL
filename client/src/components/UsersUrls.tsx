import { useEffect, useRef, useState } from 'react';
import { useDeleteShortUrlMutation, useMyUrlsQuery } from '../queries/url.queries';
import type { ShortUrlItem } from '../types';

// Displays all short URLs created by the currently signed-in user,
// with click counts, created date, Copy, and Delete actions.
function UsersUrls() {
  const { data, isLoading, isError, error } = useMyUrlsQuery();
  const deleteMutation = useDeleteShortUrlMutation();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const copyTimerRef = useRef<number | null>(null);

  const urls = data?.urls ?? [];
  const totalLinks = data?.pagination.total ?? urls.length;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopy(item: ShortUrlItem) {
    setActionError('');
    try {
      await navigator.clipboard.writeText(item.short_url);
      setCopiedId(item.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setActionError('Could not copy the link. Please copy it manually.');
    }
  }

  async function handleDelete(id: string) {
    setActionError('');
    try {
      await deleteMutation.mutateAsync(id);
    } catch (deleteError: unknown) {
      setActionError(
        deleteError instanceof Error && deleteError.message
          ? deleteError.message
          : 'Could not delete the link.'
      );
    }
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-gray-200 pb-3">
        <h2 className="text-lg font-semibold text-gray-900">Your Short URLs</h2>
        <span className="text-xs font-medium text-gray-500">
          {totalLinks} {totalLinks === 1 ? 'link' : 'links'}
        </span>
      </div>

      {actionError && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {actionError}
        </p>
      )}

      {isLoading ? (
        <p className="mt-6 text-center text-sm text-gray-500">Loading your links...</p>
      ) : isError ? (
        <p className="mt-6 text-center text-sm text-red-600" role="alert">
          {error instanceof Error && error.message
            ? error.message
            : 'Failed to load your short URLs.'}
        </p>
      ) : urls.length === 0 ? (
        <p className="mt-6 text-center text-sm text-gray-500">
          You haven&apos;t created any short links yet. Use the form above to create one.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-200">
          {urls.map((item) => {
            const isDeleting = deleteMutation.isPending && deleteMutation.variables === item.id;
            const createdLabel = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString()
              : null;

            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <a
                    href={item.short_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate font-medium text-blue-600 hover:underline"
                  >
                    {item.short_url}
                  </a>
                  <p className="truncate text-xs text-gray-500">{item.full_url}</p>
                  {createdLabel && (
                    <p className="mt-0.5 text-[11px] text-gray-400">Created {createdLabel}</p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-700">
                    {item.clicks} {item.clicks === 1 ? 'click' : 'clicks'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className="cursor-pointer rounded-md border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                  >
                    {copiedId === item.id ? 'Copied!' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    disabled={isDeleting}
                    className="cursor-pointer rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isDeleting ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default UsersUrls;
