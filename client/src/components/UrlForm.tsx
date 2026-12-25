import type { FormEvent } from 'react';
import FormField from './FormField';
import { GlobeIcon, SparkBoltIcon } from './Icons';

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
  { label: 'gouravv.me', url: 'https://gouravv.me' },
] as const;

function parseHostBadge(raw: string): { protocol: string; host: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return {
      protocol: parsed.protocol.replace(':', '').toUpperCase(),
      host: parsed.hostname.replace(/^www\./, ''),
    };
  } catch {
    return null;
  }
}

// Streamlined shortener form keeping Input -> Optional Custom Slug -> Submit immediate above the fold.
function UrlForm({
  url,
  onUrlChange,
  showSlug = false,
  slug = '',
  slugPrefix,
  onSlugChange,
  loading,
  error,
  onSubmit,
}: UrlFormProps) {
  const validPreview = parseHostBadge(url);
  const cleanSlug = slug.trim() || 'auto7ch';

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <FormField
        id="url-input"
        label="Paste long URL"
        hint={validPreview ? `${validPreview.protocol} · ${validPreview.host}` : 'http / https'}
        type="url"
        inputMode="url"
        placeholder="https://example.com/way-too-long-link?ref=launch"
        value={url}
        onChange={(event) => onUrlChange(event.target.value)}
        disabled={loading}
        required
        mono
      />

      {/* Compact inline URL host confirmation shown only after valid URL input */}
      {validPreview && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#c8ff2e]/25 bg-black px-3.5 py-2 font-mono text-xs">
          <span className="inline-flex min-w-0 items-center gap-2 text-zinc-300">
            <GlobeIcon className="h-3.5 w-3.5 shrink-0 text-[#c8ff2e]" />
            <span className="truncate">{validPreview.host}</span>
          </span>
          <span className="shrink-0 text-[#c8ff2e]">{url.trim().length} chars ready</span>
        </div>
      )}

      {/* Separate custom slug field: only rendered when user is authenticated */}
      {showSlug && (
        <div className="flex flex-col gap-1.5">
          <FormField
            id="slug-input"
            label="Custom Slug"
            hint="optional · 3-30 chars"
            type="text"
            prefix={slugPrefix}
            placeholder="my-launch"
            value={slug}
            onChange={(event) => onSlugChange?.(event.target.value)}
            disabled={loading}
            mono
          />
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
            <span>Letters, numbers, - or _</span>
            <span className="truncate text-zinc-400">
              preview:{' '}
              <span className="text-[#c8ff2e]">
                {slugPrefix}
                {cleanSlug}
              </span>
            </span>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#c8ff2e] px-7 py-3 text-sm font-bold text-black transition hover:bg-[#d8ff66] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
          type="submit"
          disabled={loading || !url.trim()}
        >
          <SparkBoltIcon className="h-4 w-4" />
          <span>{loading ? 'Snapping...' : 'Snap URL'}</span>
        </button>

        {!url.trim() ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
              Try:
            </span>
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => onUrlChange(preset.url)}
                className="cursor-pointer rounded-full border border-white/12 bg-black px-3 py-1 font-mono text-[11px] text-zinc-300 transition hover:border-[#c8ff2e]/60 hover:text-[#c8ff2e]"
              >
                {preset.label} ↗
              </button>
            ))}
          </div>
        ) : !showSlug ? (
          <span className="font-mono text-[11px] text-zinc-500">Sign in to claim custom slugs</span>
        ) : null}
      </div>

      {/* Show validation or network errors */}
      {error && (
        <p
          className="rounded-xl border border-red-500/30 bg-red-950/40 px-3.5 py-2.5 text-sm text-red-300"
          role="alert"
        >
          {error}
        </p>
      )}
    </form>
  );
}

export default UrlForm;
