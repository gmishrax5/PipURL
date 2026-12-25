// Base backend API URL (normalized without trailing slashes; override via VITE_API_URL)
const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080')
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
}

// Shared typed fetch wrapper used by all API modules.
// Always sends credentials so the HttpOnly auth cookie works across requests.
export async function apiRequest<T>(
  path: string,
  { method = 'GET', body, fallbackError = 'Request failed.' }: ApiRequestOptions = {}
): Promise<T> {
  const init: RequestInit = {
    method,
    credentials: 'include',
  };

  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new ApiError(
      'Unable to reach the server. Check your connection or backend availability.',
      0
    );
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
