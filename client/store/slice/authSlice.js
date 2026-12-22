import { createSlice } from '@reduxjs/toolkit'

// Minimal Redux slice holding canonical authenticated session state.
// Server fetching/caching is handled by TanStack Query (auth.queries.js).
const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: null,
    isAuthenticated: false,
    initialized: false,
  },
  reducers: {
    login(state, action) {
      state.user = action.payload
      state.isAuthenticated = Boolean(action.payload)
      state.initialized = true
    },
    logout(state) {
      state.user = null
      state.isAuthenticated = false
      state.initialized = true
    },
  },
})

export const { login, logout } = authSlice.actions
export const selectAuthUser = (state) => state.auth.user
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated

export default authSlice.reducer
