import { useEffect } from 'react';

const SITE_ORIGIN = 'https://pip-url.vercel.app';

export interface PageSeoOptions {
  title: string;
  description: string;
  path?: string;
  noIndex?: boolean;
}

function upsertMetaTag(
  selector: string,
  attributeName: 'name' | 'property',
  key: string,
  content: string
) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attributeName, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

// Synchronizes document title, meta tags, canonical URL, and robots directive in-place
// without emitting duplicate head elements across SPA route transitions.
export function usePageSeo({ title, description, path, noIndex = false }: PageSeoOptions) {
  useEffect(() => {
    const robotsValue = noIndex ? 'noindex, nofollow' : 'index, follow';

    document.title = title;
    upsertMetaTag('meta[name="description"]', 'name', 'description', description);
    upsertMetaTag('meta[name="robots"]', 'name', 'robots', robotsValue);
    upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);

    if (path !== undefined) {
      const normalizedPath = path === '/' ? '/' : path.replace(/\/+$/, '');
      const canonicalUrl = `${SITE_ORIGIN}${normalizedPath}`;
      upsertCanonicalLink(canonicalUrl);
      upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
      upsertMetaTag('meta[name="twitter:url"]', 'name', 'twitter:url', canonicalUrl);
    }
  }, [description, noIndex, path, title]);
}
