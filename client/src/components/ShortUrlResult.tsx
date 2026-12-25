export interface ShortUrlResultProps {
  shortUrl: string;
  copied: boolean;
  onCopy: () => void;
}

// Displays the generated short link along with a button to copy it to the clipboard.
function ShortUrlResult({ shortUrl, copied, onCopy }: ShortUrlResultProps) {
  // Render nothing until a short URL has been created
  if (!shortUrl) return null;

  return (
    <section
      className="mt-5 flex items-center justify-between gap-3 rounded-md border border-gray-200 p-3"
      aria-live="polite"
    >
      <a
        className="break-all text-blue-700 underline"
        href={shortUrl}
        target="_blank"
        rel="noreferrer"
      >
        {shortUrl}
      </a>
      <button
        className="shrink-0 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
        type="button"
        onClick={onCopy}
      >
        {copied ? 'Copied!' : 'Copy link'}
      </button>
    </section>
  );
}

export default ShortUrlResult;
