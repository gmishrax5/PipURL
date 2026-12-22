import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { store } from '../store/store.js'
import { queryClient } from './api/queryClient.js'
import './index.css'
import { ErrorFallback, NotFoundFallback } from './routing/fallbacks.jsx'
import { routeTree } from './routing/routeTree.js'

// Create the router instance and inject both Redux store and TanStack QueryClient into context
const router = createRouter({
  routeTree,
  context: { store, queryClient },
  defaultPreload: 'intent',
  defaultPreloadDelay: 50,
  defaultNotFoundComponent: NotFoundFallback,
  defaultErrorComponent: ErrorFallback,
})

// Mount the app with Redux Provider, TanStack QueryClientProvider, and TanStack RouterProvider
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} context={{ store, queryClient }} />
      </QueryClientProvider>
    </Provider>
  </StrictMode>
)
