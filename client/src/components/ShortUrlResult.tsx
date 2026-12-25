import { ArrowUpRightIcon, CheckIcon, CopyIcon } from './Icons';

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

// Displays created short link as "pipurl/<code>" while preserving real target href & clipboard copy.
function ShortUrlResult({ shortUrl, sourceLength, copied, onCopy }: ShortUrlResultProps) {
  if (!shortUrl) return null;

  const shortCode = extractShortCode(shortUrl);
  const savedPercent =
    sourceLength && sourceLength > shortUrl.length
      ? Math.round(((sourceLength - shortUrl.length) / sourceLength) * 100)
      : null;

  return (
    <section
      className="animate-fade-rise glass-bevel mt-4 flex flex-col gap-3 rounded-2xl border border-[#a3e635]/35 bg-zinc-950/95 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
      aria-live="polite"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#a3e635]" aria-hidden="true" />

        <a
          className="font-mono min-w-0 truncate text-base font-semibold text-white transition hover:text-[#a3e635]"
          href={shortUrl}
          title={shortUrl}
          target="_blank"
          rel="noreferrer"
        >
          <span className="text-zinc-500">pipurl/</span>
          <span>{shortCode}</span>
        </a>

        {savedPercent !== null && (
          <span className="shrink-0 rounded-full border border-[#a3e635]/25 bg-[#a3e635]/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#a3e635]">
            {savedPercent}% shorter
          </span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
            copied
              ? 'border-[#a3e635] bg-[#a3e635] font-semibold text-black'
              : 'border-white/15 bg-black text-zinc-200 hover:border-white/35 hover:text-white'
          }`}
          type="button"
          onClick={onCopy}
        >
          {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>

        <a
          href={shortUrl}
          target="_blank"
          rel="noreferrer"
          aria-label="Open short link in new tab"
          className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-black p-2 text-zinc-300 transition hover:border-white/35 hover:text-white"
        >
          <ArrowUpRightIcon className="h-4 w-4" />
        </a>
      </div>
    </section>
  );
}

export default ShortUrlResult;
