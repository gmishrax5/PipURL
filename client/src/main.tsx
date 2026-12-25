import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { queryClient } from './api/queryClient';
import './index.css';
import { ErrorFallback, NotFoundFallback } from './routing/fallbacks';
import { routeTree } from './routing/routeTree';
import { store } from './store/store';

// Create the router instance and inject both Redux store and TanStack QueryClient into context
const router = createRouter({
  routeTree,
  context: { store, queryClient },
  defaultPreload: 'intent',
  defaultPreloadDelay: 50,
  defaultNotFoundComponent: NotFoundFallback,
  defaultErrorComponent: ErrorFallback,
});

// Register the router type for end-to-end type-safe links, navigation, and search params
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element "#root" was not found in index.html.');
}

// Mount the app with Redux Provider, TanStack QueryClientProvider, and TanStack RouterProvider
createRoot(rootElement).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} context={{ store, queryClient }} />
      </QueryClientProvider>
    </Provider>
  </StrictMode>
);
