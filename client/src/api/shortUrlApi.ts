import type {
  AuthMessageResponse,
  CreateShortUrlInput,
  CreateShortUrlResponse,
  UrlSortMode,
  UserUrlsResponse,
} from '../types';
import { apiRequest } from './apiClient';

export interface GetMyShortUrlsParams {
  readonly page?: number;
  readonly limit?: number;
  readonly sort?: UrlSortMode;
  readonly search?: string;
}

// Send a long URL (and optional custom slug when logged in) to POST /api/create/
export async function createShortUrl(input: CreateShortUrlInput): Promise<string> {
  const body = input.slug ? { url: input.url, slug: input.slug } : { url: input.url };

  const payload = await apiRequest<CreateShortUrlResponse>('/api/create/', {
    method: 'POST',
    body,
    fallbackError: 'Could not shorten that link.',
  });

  const shortUrl = (payload.shortUrl ?? '').trim();
  if (!shortUrl) {
    throw new Error('Server did not return a short URL.');
  }

  return shortUrl;
}

// Fetch server-filtered, server-sorted, paginated short URLs plus true account summary
export function getMyShortUrls({
  page = 1,
  limit = 50,
  sort = 'newest',
  search = '',
}: GetMyShortUrlsParams = {}): Promise<UserUrlsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort,
  });

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    params.set('q', trimmedSearch);
  }

  return apiRequest<UserUrlsResponse>(`/api/urls?${params.toString()}`, {
    fallbackError: 'Could not load your short URLs.',
  });
}

// Delete a short URL owned by the currently authenticated user
export function deleteShortUrl(id: string): Promise<AuthMessageResponse> {
  return apiRequest<AuthMessageResponse>(`/api/urls/${id}`, {
    method: 'DELETE',
    fallbackError: 'Could not delete that short URL.',
  });
}
