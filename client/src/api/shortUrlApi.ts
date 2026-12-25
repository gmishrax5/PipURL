import type {
  AuthMessageResponse,
  CreateShortUrlInput,
  CreateShortUrlResponse,
  UserUrlsResponse,
} from '../types';
import { apiRequest } from './apiClient';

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

// Fetch paginated short URLs owned by the currently authenticated user
export function getMyShortUrls(page = 1, limit = 50): Promise<UserUrlsResponse> {
  return apiRequest<UserUrlsResponse>(`/api/urls?page=${page}&limit=${limit}`, {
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
