import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';

// Central Redux store combining all feature slices (DevTools enabled in development only)
export const store = configureStore({
  reducer: {
    auth: authReducer,
  },
  devTools: import.meta.env.DEV,
});

export type AppStore = typeof store;
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;

export default store;
