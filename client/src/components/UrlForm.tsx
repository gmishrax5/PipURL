import type { FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRightIcon, CloseIcon, LinkIcon } from './Icons';

export interface UrlFormProps {
  url: string;
  onUrlChange: (nextUrl: string) => void;
  showSlug?: boolean;
  slug?: string;
  slugPrefix?: string;
  onSlugChange?: (nextSlug: string) => void;
  loading: boolean;
  error: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const SAMPLE_PRESETS = [
  { label: 'PipURL Repo', url: 'https://github.com/gmishrax5/PipURL' },
  { label: 'MDN Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP' },
] as const;

function parseHostBadge(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

// Frosted obsidian composer with live host preview, optional authenticated custom slug input,
// quick presets, and crisp white primary trigger.
function UrlForm({
  url,
  onUrlChange,
  showSlug = false,
  slug = '',
  slugPrefix = 'pipurl/',
  onSlugChange,
  loading,
  error,
  onSubmit,
}: UrlFormProps) {
  const validHost = parseHostBadge(url);
  const trimmedUrl = url.trim();
  const trimmedSlug = slug.trim();
  const previewHandle = `${slugPrefix}${trimmedSlug || 'auto'}`;

  return (
    <form
      className="glass-bevel rounded-2xl border border-white/12 bg-zinc-950/90 p-5 sm:p-6"
      onSubmit={onSubmit}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3.5">
        <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
          <span className="h-2 w-2 rounded-full bg-[#a3e635]" aria-hidden="true" />
          <span>Create short link</span>
        </div>

        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] ${
            showSlug
              ? 'border-[#a3e635]/25 bg-[#a3e635]/10 text-[#a3e635]'
              : 'border-white/10 bg-white/[0.03] text-zinc-400'
          }`}
        >
          {showSlug ? 'Custom slugs active' : 'Guest mode'}
        </span>
      </div>

      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="url-input" className="text-xs font-medium text-zinc-300">
            Destination URL
          </label>

          <div className="group flex min-w-0 items-center gap-2 rounded-xl border border-white/12 bg-black px-3.5 transition focus-within:border-white/40 focus-within:ring-2 focus-within:ring-white/10">
            <LinkIcon className="h-4 w-4 shrink-0 text-zinc-500 transition group-focus-within:text-white" />
            <input
              id="url-input"
              type="url"
              inputMode="url"
              placeholder="https://example.com/very-long-link"
              value={url}
              onChange={(event) => onUrlChange(event.target.value)}
              disabled={loading}
              required
              className="font-mono min-w-0 flex-1 bg-transparent py-3 text-sm text-white outline-none placeholder:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50"
            />
            {url.length > 0 && !loading && (
              <button
                type="button"
                onClick={() => onUrlChange('')}
                aria-label="Clear URL input"
                className="shrink-0 cursor-pointer rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/8 hover:text-zinc-200"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Understated live destination readout once URL parses cleanly */}
        {validHost && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/70 px-3.5 py-2 font-mono text-[11px] text-zinc-400">
            <span className="inline-flex min-w-0 items-center gap-2 text-zinc-300">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#a3e635]" />
              <span className="truncate">{validHost}</span>
            </span>
            <span className="shrink-0 text-zinc-500">
              {trimmedUrl.length} chars → <span className="text-zinc-300">{previewHandle}</span>
            </span>
          </div>
        )}

        {/* Custom slug input: shown strictly only when authenticated */}
        {showSlug && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="slug-input" className="text-xs font-medium text-zinc-300">
                Custom slug <span className="font-normal text-zinc-500">(optional)</span>
              </label>
              <span className="font-mono text-[11px] text-zinc-500">3–30 characters</span>
            </div>

            <div className="group flex min-w-0 items-center overflow-hidden rounded-xl border border-white/12 bg-black transition focus-within:border-white/40 focus-within:ring-2 focus-within:ring-white/10">
              <span className="shrink-0 border-r border-white/10 bg-white/[0.03] px-3.5 py-3 font-mono text-xs text-zinc-400">
                {slugPrefix}
              </span>
              <input
                id="slug-input"
                type="text"
                placeholder="my-launch"
                value={slug}
                onChange={(event) => onSlugChange?.(event.target.value)}
                disabled={loading}
                className="font-mono min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-zinc-600 disabled:cursor-not-allowed disabled:opacity-50"
              />
              {trimmedSlug && (
                <span className="hidden shrink-0 pr-3 font-mono text-[11px] text-[#a3e635] sm:inline">
                  {slugPrefix}
                  {trimmedSlug}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <button
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black shadow-[0_1px_16px_rgba(255,255,255,0.16)] transition hover:bg-zinc-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-zinc-500 disabled:shadow-none sm:w-auto"
            type="submit"
            disabled={loading || !trimmedUrl}
          >
            <span>{loading ? 'Shortening...' : 'Shorten link'}</span>
            {!loading && <ArrowRightIcon className="h-3.5 w-3.5" />}
          </button>

          {!trimmedUrl ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span>Try:</span>
              {SAMPLE_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => onUrlChange(preset.url)}
                  className="cursor-pointer rounded-full border border-white/10 bg-black px-3 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-white/30 hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : !showSlug ? (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1 text-xs text-zinc-400 transition hover:text-white"
            >
              <span>Sign in to customize slug</span>
              <ArrowRightIcon className="h-3 w-3" />
            </Link>
          ) : null}
        </div>

        {error && (
          <p
            className="rounded-xl border border-red-500/30 bg-red-950/35 px-3.5 py-2.5 text-xs text-red-300"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    </form>
  );
}

export default UrlForm;
