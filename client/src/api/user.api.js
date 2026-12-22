import { ApiError, apiRequest } from './apiClient.js'

let inFlightUserRequest = null

// Validate credentials with POST /api/auth/login (sets the HttpOnly accessToken cookie
// and returns the authenticated user profile in the same response).
export function loginUser({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    fallbackError: 'Invalid email or password.',
  })
}

// Create a new account with POST /api/auth/register (user logs in afterward)
export function registerUser({ name, email, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    fallbackError: 'Could not create account. Please try again.',
  })
}

// Clear the HttpOnly auth cookie via POST /api/auth/logout
export function logoutUser() {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    fallbackError: 'Could not log out. Please try again.',
  })
}

// Check the current session cookie via GET /api/auth/me.
// Returns null only on 401 (logged out); rethrows unexpected 5xx/network errors
// so Redux does not lock initialized=true when the backend is temporarily down.
export async function getCurrentUser() {
  if (inFlightUserRequest) {
    return inFlightUserRequest
  }

  inFlightUserRequest = apiRequest('/api/auth/me', {
    fallbackError: 'Authentication required.',
  })
    .then((data) => data?.user ?? null)
    .catch((error) => {
      if (error instanceof ApiError && error.status === 401) {
        return null
      }
      throw error
    })
    .finally(() => {
      inFlightUserRequest = null
    })

  return inFlightUserRequest
}
