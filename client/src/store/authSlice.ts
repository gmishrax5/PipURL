import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../types';
import type { RootState } from './store';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  initialized: boolean;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  initialized: false,
};

// Minimal Redux slice holding canonical authenticated session state.
// Server fetching/caching is handled by TanStack Query (src/queries/).
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    login(state, action: PayloadAction<User | null>) {
      state.user = action.payload;
      state.isAuthenticated = Boolean(action.payload);
      state.initialized = true;
    },
    logout(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.initialized = true;
    },
  },
});

export const { login, logout } = authSlice.actions;

export const selectAuthUser = (state: RootState): User | null => state.auth.user;
export const selectIsAuthenticated = (state: RootState): boolean => state.auth.isAuthenticated;

export default authSlice.reducer;
