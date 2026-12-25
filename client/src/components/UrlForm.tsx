import type { FormEvent } from 'react';
import FormField from './FormField';

export interface UrlFormProps {
  url: string;
  onUrlChange: (nextUrl: string) => void;
  showSlug?: boolean;
  slug?: string;
  onSlugChange?: (nextSlug: string) => void;
  loading: boolean;
  error: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

// Controlled form component for entering a long URL (and optional custom slug when logged in).
function UrlForm({
  url,
  onUrlChange,
  showSlug = false,
  slug = '',
  onSlugChange,
  loading,
  error,
  onSubmit,
}: UrlFormProps) {
  return (
    <form className="mt-5 flex flex-col gap-3" onSubmit={onSubmit}>
      <FormField
        id="url-input"
        label="Paste a long URL"
        type="url"
        inputMode="url"
        placeholder="https://example.com"
        value={url}
        onChange={(event) => onUrlChange(event.target.value)}
        disabled={loading}
        required
      />

      {/* Separate custom slug field: only rendered when user is authenticated */}
      {showSlug && (
        <div className="flex flex-col gap-1">
          <FormField
            id="slug-input"
            label="Custom URL slug (optional)"
            type="text"
            placeholder="my-custom-link"
            value={slug}
            onChange={(event) => onSlugChange?.(event.target.value)}
            disabled={loading}
          />
          <p className="text-xs text-gray-500">
            Leave blank for a random short code, or enter 3-30 characters (letters, numbers, - or
            _).
          </p>
        </div>
      )}

      {/* Disable submission while loading or when the input only contains spaces */}
      <button
        className="cursor-pointer rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        type="submit"
        disabled={loading || !url.trim()}
      >
        {loading ? 'Shortening...' : 'Shorten link'}
      </button>

      {/* Show validation or network errors */}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export default UrlForm;
