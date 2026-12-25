import { QueryClient } from '@tanstack/react-query';

// Shared TanStack Query client with clean defaults for API caching & retries
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
