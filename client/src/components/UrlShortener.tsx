import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { useCreateShortUrlMutation } from '../queries/url.queries';
import { selectIsAuthenticated } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';
import ShortUrlResult from './ShortUrlResult';
import UrlForm from './UrlForm';

const SLUG_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;
const RESERVED_SLUGS = new Set(['api', 'auth', 'dashboard', 'health', 'ready']);

// Reusable URL shortener panel shared by HomePage and DashboardPage.
// Only shows the custom slug input when the user is authenticated in Redux.
function UrlShortener() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const createMutation = useCreateShortUrlMutation();
  const [url, setUrl] = useState('');
  const [slug, setSlug] = useState('');
  const [shortUrl, setShortUrl] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  function handleUrlChange(nextUrl: string) {
    setUrl(nextUrl);
    if (error) setError('');
  }

  function handleSlugChange(nextSlug: string) {
    setSlug(nextSlug);
    if (error) setError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setShortUrl('');
    setCopied(false);

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url.trim());
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Invalid protocol');
      }
    } catch {
      setError('Enter a valid URL starting with http:// or https://');
      return;
    }

    const trimmedSlug = isAuthenticated ? slug.trim() : '';
    if (trimmedSlug) {
      if (!SLUG_REGEX.test(trimmedSlug)) {
        setError('Custom slug must be 3-30 characters using letters, numbers, "-" or "_".');
        return;
      }
      if (RESERVED_SLUGS.has(trimmedSlug.toLowerCase())) {
        setError('That custom slug is reserved.');
        return;
      }
    }

    try {
      const created = await createMutation.mutateAsync(
        trimmedSlug ? { url: parsedUrl.href, slug: trimmedSlug } : { url: parsedUrl.href }
      );
      setShortUrl(created);
      setUrl('');
      setSlug('');
      if (isAuthenticated && pathname !== '/dashboard') {
        await navigate({ to: '/dashboard' });
      }
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error && requestError.message
          ? requestError.message
          : 'Could not connect to the server. Please try again.'
      );
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shortUrl);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Could not copy the link. Select it and copy it instead.');
    }
  }

  return (
    <>
      <UrlForm
        url={url}
        onUrlChange={handleUrlChange}
        showSlug={isAuthenticated}
        slug={slug}
        onSlugChange={handleSlugChange}
        loading={createMutation.isPending}
        error={error}
        onSubmit={handleSubmit}
      />
      <ShortUrlResult shortUrl={shortUrl} copied={copied} onCopy={() => void copyLink()} />
    </>
  );
}

export default UrlShortener;
