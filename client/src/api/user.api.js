import { ApiError, apiRequest } from './apiClient.js'

// In-memory session cache: undefined = unknown, null = logged out, object = user
let cachedUser
let inFlightUserRequest = null

// Validate credentials with POST /api/auth/login and clear stale cache so /me re-fetches user info
export async function loginUser({ email, password }) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    fallbackError: 'Invalid email or password.',
  })
  cachedUser = undefined
  return data
}

// Create a new account with POST /api/auth/register (user logs in afterward)
export function registerUser({ name, email, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    fallbackError: 'Could not create account. Please try again.',
  })
}

// Clear the HttpOnly auth cookie via POST /api/auth/logout and update cached session immediately
export async function logoutUser() {
  const data = await apiRequest('/api/auth/logout', {
    method: 'POST',
    fallbackError: 'Could not log out. Please try again.',
  })
  cachedUser = null
  return data
}

// Check the current session cookie via GET /api/auth/me with in-memory caching & deduplication.
// Prevents redundant /me requests on hover preloads and route switches.
export async function getCurrentUser() {
  if (cachedUser !== undefined) {
    return cachedUser
  }

  if (inFlightUserRequest) {
    return inFlightUserRequest
  }

  inFlightUserRequest = apiRequest('/api/auth/me', {
    fallbackError: 'Authentication required.',
  })
    .then((data) => {
      cachedUser = data?.user ?? null
      return cachedUser
    })
    .catch((error) => {
      // Cache logged-out state on 401; leave cache unpopulated on transient network errors
      if (error instanceof ApiError && error.status === 401) {
        cachedUser = null
      }
      return null
    })
    .finally(() => {
      inFlightUserRequest = null
    })

  return inFlightUserRequest
}
