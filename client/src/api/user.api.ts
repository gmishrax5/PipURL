import type {
  AuthMessageResponse,
  CurrentUserResponse,
  LoginCredentials,
  LoginResponse,
  RegisterPayload,
  User,
} from '../types';
import { ApiError, apiRequest } from './apiClient';

let inFlightUserRequest: Promise<User | null> | null = null;

// Validate credentials with POST /api/auth/login (sets HttpOnly cookie and returns user)
export function loginUser(credentials: LoginCredentials): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: credentials,
    fallbackError: 'Invalid email or password.',
  });
}

// Create a new account with POST /api/auth/register (user logs in afterward)
export function registerUser(payload: RegisterPayload): Promise<AuthMessageResponse> {
  return apiRequest<AuthMessageResponse>('/api/auth/register', {
    method: 'POST',
    body: payload,
    fallbackError: 'Could not create account. Please try again.',
  });
}

// Clear the HttpOnly auth cookie via POST /api/auth/logout
export function logoutUser(): Promise<AuthMessageResponse> {
  return apiRequest<AuthMessageResponse>('/api/auth/logout', {
    method: 'POST',
    fallbackError: 'Could not log out. Please try again.',
  });
}

// Check the current session cookie via GET /api/auth/me.
// Returns null only on 401 (logged out); rethrows unexpected 5xx/network errors.
export async function getCurrentUser(): Promise<User | null> {
  if (inFlightUserRequest) {
    return inFlightUserRequest;
  }

  inFlightUserRequest = apiRequest<CurrentUserResponse>('/api/auth/me', {
    fallbackError: 'Authentication required.',
  })
    .then((data) => data.user ?? null)
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        return null;
      }
      throw error;
    })
    .finally(() => {
      inFlightUserRequest = null;
    });

  return inFlightUserRequest;
}
