const IPV4_HOSTNAME_REGEX = /^\d{1,3}(?:\.\d{1,3}){3}$/;

// Extract the short code segment from a full short URL (e.g. "https://pipurl.vercel.app/abc" -> "abc").
export function extractShortCode(shortUrl: string): string {
  try {
    return new URL(shortUrl).pathname.replace(/^\/+/, '');
  } catch {
    const segments = shortUrl.split('/').filter(Boolean);
    return segments.at(-1) ?? shortUrl;
  }
}

// Ensure shared/copied short URLs use the HTTPS app origin rather than leaking a raw backend IP.
export function getShareableShortUrl(rawShortUrl: string, fallbackCode?: string): string {
  const trimmed = rawShortUrl.trim();
  const code = fallbackCode?.trim() || extractShortCode(trimmed);
  if (!code) return trimmed;

  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    try {
      const parsed = new URL(trimmed);
      if (IPV4_HOSTNAME_REGEX.test(parsed.hostname) || parsed.protocol === 'http:') {
        return `${window.location.origin}/${code}`;
      }
    } catch {
      return `${window.location.origin}/${code}`;
    }
  }

  return trimmed;
}
