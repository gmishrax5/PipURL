// Base backend API URL (set VITE_API_URL in .env to override the local default)
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080'

// Error subclass that preserves the HTTP status code from the backend response
export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

// Shared fetch wrapper used by all API modules.
// Always sends credentials so the HttpOnly auth cookie works across requests.
export async function apiRequest(
  path,
  { method = 'GET', body, fallbackError = 'Request failed.' } = {}
) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const contentType = res.headers.get('content-type') || ''
  const payload = contentType.includes('application/json') ? await res.json() : await res.text()

  if (!res.ok) {
    const message =
      typeof payload === 'object' && payload !== null
        ? payload.error || payload.message
        : payload
    throw new ApiError(message || fallbackError, res.status)
  }

  return payload
}
