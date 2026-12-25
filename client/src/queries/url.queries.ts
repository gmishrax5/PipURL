import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createShortUrl, deleteShortUrl, getMyShortUrls } from '../api/shortUrlApi';

export const urlQueryKeys = {
  all: ['urls'] as const,
  mine: ['urls', 'mine'] as const,
};

export const myUrlsQueryOptions = queryOptions({
  queryKey: urlQueryKeys.mine,
  queryFn: () => getMyShortUrls(),
  staleTime: 30 * 1000,
  // Automatically refresh click counts when returning to the Dashboard tab
  refetchOnWindowFocus: true,
});

// Query hook for reading the signed-in user's links on DashboardPage
export function useMyUrlsQuery() {
  return useQuery(myUrlsQueryOptions);
}

// URL creation mutation: invalidates the user's URL list so Dashboard stays fresh
export function useCreateShortUrlMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: createShortUrl,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: urlQueryKeys.mine });
    },
  });
}

// URL deletion mutation: refreshes the user's URL list after deleting
export function useDeleteShortUrlMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: deleteShortUrl,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: urlQueryKeys.mine });
    },
  });
}
