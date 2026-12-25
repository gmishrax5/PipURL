import { ArrowRightIcon, ArrowUpRightIcon, CheckIcon, CopyIcon } from './Icons';

export interface ShortUrlResultProps {
  shortUrl: string;
  sourceLength?: number;
  copied: boolean;
  onCopy: () => void;
}

function extractShortCode(shortUrl: string): string {
  try {
    return new URL(shortUrl).pathname.replace(/^\/+/, '');
  } catch {
    const segments = shortUrl.split('/').filter(Boolean);
    return segments.at(-1) ?? shortUrl;
  }
}

// Displays the short link cleanly as "pipurl/<code>" while preserving the real href and copy target.
function ShortUrlResult({ shortUrl, sourceLength, copied, onCopy }: ShortUrlResultProps) {
  // Render nothing until a short URL has been created
  if (!shortUrl) return null;

  const shortCode = extractShortCode(shortUrl);
  const savedPercent =
    sourceLength && sourceLength > shortUrl.length
      ? Math.round(((sourceLength - shortUrl.length) / sourceLength) * 100)
      : null;

  return (
    <section
      className="animate-panel-enter mt-5 overflow-hidden rounded-2xl border border-[#c8ff2e]/45 bg-black"
      aria-live="polite"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#070709] px-4 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#c8ff2e]">
          <span className="h-2 w-2 rounded-full bg-[#c8ff2e]" />
          <span>Ready</span>
          <ArrowRightIcon className="h-3 w-3 text-zinc-500" />
          <span className="text-zinc-400">Live Link</span>
        </div>

        {sourceLength ? (
          <span className="rounded-full border border-[#c8ff2e]/30 bg-[#c8ff2e]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#c8ff2e]">
            {savedPercent !== null ? `${savedPercent}% shorter` : `${shortUrl.length} chars`}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <a
          className="font-mono min-w-0 truncate text-base font-semibold text-white transition hover:text-[#c8ff2e]"
          href={shortUrl}
          title={shortUrl}
          target="_blank"
          rel="noreferrer"
        >
          <span className="text-zinc-500">pipurl</span>
          <span className="text-[#c8ff2e]">/</span>
          <span>{shortCode}</span>
        </a>

        <div className="flex shrink-0 items-center gap-2">
          <button
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 font-mono text-xs font-semibold transition ${
              copied
                ? 'border-[#c8ff2e] bg-[#c8ff2e] text-black'
                : 'border-white/15 bg-[#070709] text-zinc-100 hover:border-white/40'
            }`}
            type="button"
            onClick={onCopy}
          >
            {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>

          <a
            href={shortUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Open short link in new tab"
            className="inline-flex items-center justify-center rounded-full border border-white/15 bg-[#070709] p-2 text-zinc-300 transition hover:border-white/40 hover:text-white"
          >
            <ArrowUpRightIcon className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}

export default ShortUrlResult;
