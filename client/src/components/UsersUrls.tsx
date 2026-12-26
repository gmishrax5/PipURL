import { useEffect, useRef, useState } from 'react';
import { useDeleteShortUrlMutation, useMyUrlsQuery } from '../queries/url.queries';
import type { ShortUrlItem, UrlSortMode } from '../types';
import { getShareableShortUrl } from '../utils/shortUrl';
import { ArrowUpRightIcon, CheckIcon, CopyIcon, LinkIcon, TrashIcon } from './Icons';

function extractHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'destination';
  }
}

// Paginated user links table with debounced server-side search & sorting,
// proportional click gauges, Copy, Visit, and 2-step Delete confirmation.
function UsersUrls() {
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortMode, setSortMode] = useState<UrlSortMode>('newest');
  const { data, isLoading, isFetching, isError, error } = useMyUrlsQuery({
    page,
    sort: sortMode,
    search: debouncedSearch,
  });
  const deleteMutation = useDeleteShortUrlMutation();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const copyTimerRef = useRef<number | null>(null);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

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

  const urls = data?.urls ?? [];
  const totalAccountLinks = data?.summary?.totalLinks ?? data?.pagination.total ?? urls.length;
  const totalFilteredLinks = data?.pagination.total ?? urls.length;
  const totalPages = data?.pagination.totalPages ?? 1;
  const maxClicks = urls.reduce((highest, item) => Math.max(highest, item.clicks), 0);

  async function handleCopy(item: ShortUrlItem) {
    setActionError('');
    try {
      await navigator.clipboard.writeText(getShareableShortUrl(item.short_url, item.short_code));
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
    <section className="glass-bevel overflow-hidden rounded-2xl border border-white/12 bg-zinc-950/90">
      <div className="flex flex-col gap-3 border-b border-white/8 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-base font-semibold tracking-tight text-white">
            Your links
          </h2>
          <span className="rounded-full border border-white/10 bg-black px-2.5 py-0.5 font-mono text-[11px] text-zinc-400 tabular-nums">
            {debouncedSearch ? `${totalFilteredLinks} / ${totalAccountLinks}` : totalAccountLinks}
          </span>
        </div>

        {(totalAccountLinks > 0 || searchTerm.length > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-xl border border-white/10 bg-black p-1 text-xs font-medium"
              role="group"
              aria-label="Sort links"
            >
              <button
                type="button"
                onClick={() => {
                  setSortMode('newest');
                  setPage(1);
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                  sortMode === 'newest'
                    ? 'bg-white/12 text-white'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                Newest
              </button>
              <button
                type="button"
                onClick={() => {
                  setSortMode('clicks');
                  setPage(1);
                }}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                  sortMode === 'clicks'
                    ? 'bg-white/12 text-white'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {sortMode === 'clicks' && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#a3e635]" aria-hidden="true" />
                )}
                <span>Most clicked</span>
              </button>
            </div>

            <input
              type="search"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPage(1);
              }}
              placeholder="Search slug or URL..."
              aria-label="Filter your short URLs"
              className="w-full rounded-xl border border-white/12 bg-black px-3.5 py-1.5 font-mono text-xs text-white outline-none placeholder:text-zinc-600 focus:border-white/35 sm:w-52"
            />
          </div>
        )}
      </div>

      {actionError && (
        <p
          className="m-4 rounded-xl border border-red-500/30 bg-red-950/35 px-4 py-2 text-xs text-red-300"
          role="alert"
        >
          {actionError}
        </p>
      )}

      {isLoading ? (
        <p className="py-14 text-center font-mono text-xs text-zinc-500">Loading your links...</p>
      ) : isError ? (
        <p className="px-4 py-12 text-center text-xs text-red-300" role="alert">
          {error instanceof Error && error.message
            ? error.message
            : 'Failed to load your short URLs.'}
        </p>
      ) : urls.length === 0 ? (
        debouncedSearch ? (
          <p className="py-12 text-center font-mono text-xs text-zinc-500">
            No matches for &ldquo;{debouncedSearch}&rdquo;.
          </p>
        ) : (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-black text-zinc-400">
              <LinkIcon className="h-4 w-4" />
            </div>
            <p className="mt-3 text-sm font-medium text-zinc-200">No links yet</p>
            <p className="mt-1 text-xs text-zinc-500">
              Shorten a URL above to create your first link.
            </p>
          </div>
        )
      ) : (
        <ul
          className={`divide-y divide-white/8 transition-opacity duration-150 ${
            isFetching ? 'opacity-70' : 'opacity-100'
          }`}
        >
          {urls.map((item) => {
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
              maxClicks > 0 ? Math.max(5, Math.round((item.clicks / maxClicks) * 100)) : 0;
            const shareUrl = getShareableShortUrl(item.short_url, item.short_code);

            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 flex-1">
                  <a
                    href={shareUrl}
                    title={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono inline-block max-w-full truncate text-sm font-semibold text-white transition hover:text-[#a3e635]"
                  >
                    <span className="text-zinc-500">pipurl/</span>
                    <span>{item.short_code}</span>
                  </a>

                  <p className="mt-1 truncate text-xs text-zinc-400">{item.full_url}</p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-zinc-500">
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
                  <div className="mr-1 flex min-w-[90px] flex-col gap-1 rounded-xl border border-white/8 bg-black px-3 py-1.5">
                    <div className="flex items-baseline justify-between gap-2 font-mono">
                      <span className="text-xs font-semibold text-white tabular-nums">
                        {item.clicks}
                      </span>
                      <span className="text-[10px] text-zinc-500">
                        {item.clicks === 1 ? 'click' : 'clicks'}
                      </span>
                    </div>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-[#a3e635] transition-all duration-300"
                        style={{ width: `${shareWidth}%` }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      copiedId === item.id
                        ? 'border-[#a3e635] bg-[#a3e635] font-semibold text-black'
                        : 'border-white/12 bg-black text-zinc-200 hover:border-white/30 hover:text-white'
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
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Visit ${item.short_code}`}
                    className="inline-flex items-center justify-center rounded-xl border border-white/12 bg-black p-2 text-zinc-400 transition hover:border-white/30 hover:text-white"
                  >
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleDeleteClick(item.id)}
                    onBlur={() => setConfirmDeleteId(null)}
                    disabled={isDeleting}
                    aria-label={`Delete ${item.short_code}`}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isConfirming
                        ? 'border-red-500 bg-red-600 text-white'
                        : 'border-white/12 bg-black text-zinc-400 hover:border-red-500/40 hover:bg-red-950/30 hover:text-red-300'
                    }`}
                  >
                    <TrashIcon className="h-3.5 w-3.5" />
                    <span>{isDeleting ? '...' : isConfirming ? 'Confirm?' : 'Delete'}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-white/8 px-5 py-3.5 font-mono text-xs sm:px-6">
          <span className="text-zinc-500">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page <= 1}
              className="cursor-pointer rounded-xl border border-white/12 bg-black px-3 py-1.5 text-zinc-300 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page >= totalPages}
              className="cursor-pointer rounded-xl border border-white/12 bg-black px-3 py-1.5 text-zinc-300 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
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
