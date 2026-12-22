import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider, createRouter } from '@tanstack/react-router'
import './index.css'
import { ErrorFallback, NotFoundFallback } from './routing/fallbacks.jsx'
import { routeTree } from './routing/routeTree.js'

// Create the router instance using recommended defaults from the TanStack Router docs
const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadDelay: 50,
  defaultNotFoundComponent: NotFoundFallback,
  defaultErrorComponent: ErrorFallback,
})

// Mount the app inside StrictMode with RouterProvider supplying routing context
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)
