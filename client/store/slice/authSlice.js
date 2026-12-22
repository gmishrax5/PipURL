import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { getCurrentUser } from '../../src/api/user.api.js'

// Check the HttpOnly cookie once on app load via GET /api/auth/me
export const fetchCurrentUser = createAsyncThunk('auth/fetchCurrentUser', getCurrentUser)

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
  extraReducers: (builder) => {
    builder.addCase(fetchCurrentUser.fulfilled, (state, action) => {
      state.user = action.payload
      state.isAuthenticated = Boolean(action.payload)
      state.initialized = true
    })
  },
})

export const { login, logout } = authSlice.actions
export const selectAuthUser = (state) => state.auth.user
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated

export default authSlice.reducer
