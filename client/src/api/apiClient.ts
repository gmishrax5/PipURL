// Base backend API URL (dev defaults to localhost:8080; prod uses VITE_API_URL or same-origin /api proxy)
const rawApiUrl = import.meta.env.VITE_API_URL;
const API_URL = (
  rawApiUrl !== undefined ? rawApiUrl : import.meta.env.DEV ? 'http://localhost:8080' : ''
)
  .trim()
  .replace(/\/+$/, '');

// Error subclass that preserves the HTTP status code from the backend response
export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: unknown;
  readonly fallbackError?: string;
  readonly credentials?: RequestCredentials;
  readonly retry?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

// Shared typed fetch wrapper used by all API modules.
// Always sends credentials by default and retries idempotent GET calls once on transient network/502/503 blips.
export async function apiRequest<T>(
  path: string,
  {
    method = 'GET',
    body,
    fallbackError = 'Request failed.',
    credentials = 'include',
    retry,
  }: ApiRequestOptions = {}
): Promise<T> {
  const init: RequestInit = {
    method,
    credentials,
  };

  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  const targetUrl = `${API_URL}${path}`;
  const shouldRetry = retry ?? method === 'GET';
  const maxAttempts = shouldRetry ? 2 : 1;
  let res: Response | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      res = await fetch(targetUrl, init);
      if (attempt < maxAttempts && (res.status === 502 || res.status === 503)) {
        await sleep(800);
        continue;
      }
      break;
    } catch (networkError: unknown) {
      if (attempt < maxAttempts) {
        await sleep(800);
        continue;
      }
      console.error(`[PipURL API] Request failed for ${method} ${targetUrl}:`, networkError);
      const message =
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'You appear to be offline. Check your internet connection and retry.'
          : 'Unable to reach the backend server right now. Check your network or CORS configuration and try again.';
      throw new ApiError(message, 0);
    }
  }

  if (!res) {
    throw new ApiError('Unable to reach the backend server. Please try again.', 0);
  }

  const contentType = res.headers.get('content-type') || '';
  const payload: unknown = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    let message = fallbackError;
    if (typeof payload === 'object' && payload !== null) {
      if ('error' in payload && typeof payload.error === 'string' && payload.error) {
        message = payload.error;
      } else if ('message' in payload && typeof payload.message === 'string' && payload.message) {
        message = payload.message;
      }
    } else if (typeof payload === 'string' && payload.trim()) {
      message = payload;
    }

    throw new ApiError(message, res.status);
  }

  return payload as T;
}
