import { useEffect, useRef, useState } from 'react';
import { useDeleteShortUrlMutation, useMyUrlsQuery } from '../queries/url.queries';
import type { ShortUrlItem } from '../types';
import { ArrowUpRightIcon, CheckIcon, CopyIcon, LinkIcon, TrashIcon } from './Icons';

type SortMode = 'newest' | 'clicks';

function extractHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'destination';
  }
}

// Displays the signed-in user's paginated short URLs with search, sort,
// proportional click bars, Copy, Visit, and self-canceling inline Delete confirmation.
function UsersUrls() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error } = useMyUrlsQuery(page);
  const deleteMutation = useDeleteShortUrlMutation();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [actionError, setActionError] = useState('');
  const copyTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  const urls = data?.urls ?? [];
  const totalLinks = data?.pagination.total ?? urls.length;
  const totalPages = data?.pagination.totalPages ?? 1;
  const maxClicks = urls.reduce((highest, item) => Math.max(highest, item.clicks), 0);

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const filteredUrls = normalizedQuery
    ? urls.filter(
        (item) =>
          `pipurl/${item.short_code}`.toLowerCase().includes(normalizedQuery) ||
          item.short_url.toLowerCase().includes(normalizedQuery) ||
          item.full_url.toLowerCase().includes(normalizedQuery) ||
          item.short_code.toLowerCase().includes(normalizedQuery)
      )
    : urls;

  const displayedUrls =
    sortMode === 'clicks' ? [...filteredUrls].sort((a, b) => b.clicks - a.clicks) : filteredUrls;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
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

  async function handleDeleteClick(id: string) {
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
      confirmTimerRef.current = window.setTimeout(() => setConfirmDeleteId(null), 3000);
      return;
    }

    setConfirmDeleteId(null);
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }

    setActionError('');
    try {
      await deleteMutation.mutateAsync(id);
      if (urls.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
    } catch (deleteError: unknown) {
      setActionError(
        deleteError instanceof Error && deleteError.message
          ? deleteError.message
          : 'Could not delete the link.'
      );
    }
  }

  return (
    <section className="rounded-3xl border border-white/12 bg-[#070709] p-6 sm:p-7">
      <div className="flex flex-col gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white">Your Links</h2>
          <p className="font-mono text-xs text-zinc-500">
            {totalLinks} {totalLinks === 1 ? 'link' : 'links'} live
          </p>
        </div>

        {urls.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-full border border-white/12 bg-black p-1 font-mono text-[11px]"
              role="group"
              aria-label="Sort links"
            >
              <button
                type="button"
                onClick={() => setSortMode('newest')}
                className={`cursor-pointer rounded-full px-3 py-1 transition ${
                  sortMode === 'newest'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Newest
              </button>
              <button
                type="button"
                onClick={() => setSortMode('clicks')}
                className={`cursor-pointer rounded-full px-3 py-1 transition ${
                  sortMode === 'clicks'
                    ? 'bg-[#c8ff2e] font-semibold text-black'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Most Clicked
              </button>
            </div>

            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search slug or URL..."
              aria-label="Filter your short URLs"
              className="w-full rounded-full border border-white/12 bg-black px-3.5 py-1.5 font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-[#c8ff2e] sm:w-52"
            />
          </div>
        )}
      </div>

      {actionError && (
        <p
          className="mt-4 rounded-2xl border border-red-500/30 bg-red-950/40 px-4 py-2 text-sm text-red-300"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {isLoading ? (
        <p className="py-12 text-center font-mono text-xs uppercase tracking-wider text-zinc-500">
          Syncing your links...
        </p>
      ) : isError ? (
        <p className="py-10 text-center text-sm text-red-300" role="alert">
          {error instanceof Error && error.message
            ? error.message
            : 'Failed to load your short URLs.'}
        </p>
      ) : urls.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/12 bg-black text-zinc-500">
            <LinkIcon className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-zinc-200">Nothing here yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Drop a URL above and claim your first custom slug.
          </p>
        </div>
      ) : displayedUrls.length === 0 ? (
        <p className="py-10 text-center font-mono text-xs text-zinc-500">
          No matches for &ldquo;{searchTerm}&rdquo;.
        </p>
      ) : (
        <ul className="divide-y divide-white/8">
          {displayedUrls.map((item) => {
            const isDeleting = deleteMutation.isPending && deleteMutation.variables === item.id;
            const isConfirming = confirmDeleteId === item.id;
            const createdLabel = item.createdAt
              ? new Date(item.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : null;
            const shareWidth =
              maxClicks > 0 ? Math.max(4, Math.round((item.clicks / maxClicks) * 100)) : 0;

            return (
              <li
                key={item.id}
                className="flex flex-col gap-4 py-4 transition hover:bg-white/[0.015] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={item.short_url}
                      title={item.short_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono truncate text-sm font-semibold text-white transition hover:text-[#c8ff2e]"
                    >
                      <span className="text-zinc-500">pipurl</span>
                      <span className="text-[#c8ff2e]">/</span>
                      <span>{item.short_code}</span>
                    </a>
                  </div>

                  <p className="mt-1 truncate text-xs text-zinc-400">{item.full_url}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-zinc-500">
                    <span>{extractHostname(item.full_url)}</span>
                    {createdLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{createdLabel}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
                  <div className="mr-1 flex min-w-[86px] flex-col gap-1 rounded-xl border border-white/10 bg-black px-3 py-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {item.clicks}
                      </span>
                      <span className="font-mono text-[10px] uppercase text-zinc-500">
                        {item.clicks === 1 ? 'click' : 'clicks'}
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#c8ff2e] transition-all duration-300"
                        style={{ width: `${shareWidth}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium transition ${
                      copiedId === item.id
                        ? 'border-[#c8ff2e] bg-[#c8ff2e] text-black'
                        : 'border-white/14 bg-black text-zinc-300 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    {copiedId === item.id ? (
                      <CheckIcon className="h-3.5 w-3.5" />
                    ) : (
                      <CopyIcon className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedId === item.id ? 'Copied' : 'Copy'}</span>
                  </button>

                  <a
                    href={item.short_url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Visit ${item.short_code}`}
                    className="inline-flex items-center justify-center rounded-full border border-white/14 bg-black p-2 text-zinc-400 transition hover:border-white/35 hover:text-white"
                  >
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleDeleteClick(item.id)}
                    onBlur={() => setConfirmDeleteId(null)}
                    disabled={isDeleting}
                    aria-label={`Delete ${item.short_code}`}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 font-mono text-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isConfirming
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-white/14 bg-black text-zinc-400 hover:border-red-500/40 hover:bg-red-950/40 hover:text-red-300'
                    }`}
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    <span>{isDeleting ? '...' : isConfirming ? 'Confirm?' : 'Del'}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Pagination controls shown only when user has multiple pages */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4 font-mono text-xs">
          <span className="text-zinc-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1}
              className="cursor-pointer rounded-full border border-white/14 bg-black px-3.5 py-1.5 text-zinc-300 transition hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages}
              className="cursor-pointer rounded-full border border-white/14 bg-black px-3.5 py-1.5 text-zinc-300 transition hover:border-white/35 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default UsersUrls;
