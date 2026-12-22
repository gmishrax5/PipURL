import { configureStore } from '@reduxjs/toolkit'
import authReducer from './slice/authSlice.js'

// Central Redux store combining all feature slices (DevTools enabled in development only)
export const store = configureStore({
  reducer: {
    auth: authReducer,
  },
  devTools: import.meta.env.DEV,
})

export default store
