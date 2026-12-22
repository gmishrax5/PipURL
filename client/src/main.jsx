import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import { store } from '../store/store.js'
import './index.css'
import { ErrorFallback, NotFoundFallback } from './routing/fallbacks.jsx'
import { routeTree } from './routing/routeTree.js'

// Create the router instance and inject the Redux store into router context
const router = createRouter({
  routeTree,
  context: { store },
  defaultPreload: 'intent',
  defaultPreloadDelay: 50,
  defaultNotFoundComponent: NotFoundFallback,
  defaultErrorComponent: ErrorFallback,
})

// Mount the app inside StrictMode with Redux Provider and TanStack RouterProvider
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={router} context={{ store }} />
    </Provider>
  </StrictMode>
)
