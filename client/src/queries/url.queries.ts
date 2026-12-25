import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createShortUrl, deleteShortUrl, getMyShortUrls } from '../api/shortUrlApi';

export const urlQueryKeys = {
  all: ['urls'] as const,
  mine: (page = 1) => ['urls', 'mine', page] as const,
};

export function myUrlsQueryOptions(page = 1) {
  return queryOptions({
    queryKey: urlQueryKeys.mine(page),
    queryFn: () => getMyShortUrls(page),
    staleTime: 30 * 1000,
    // Automatically refresh click counts when returning to the Dashboard tab
    refetchOnWindowFocus: true,
  });
}

// Query hook for reading a page of the signed-in user's links on DashboardPage
export function useMyUrlsQuery(page = 1) {
  return useQuery(myUrlsQueryOptions(page));
}

// URL creation mutation: invalidates all cached URL pages so Dashboard stays fresh
export function useCreateShortUrlMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: createShortUrl,
    onSuccess: () => qc.invalidateQueries({ queryKey: urlQueryKeys.all }),
  });
}

// URL deletion mutation: refreshes cached URL pages after deleting
export function useDeleteShortUrlMutation() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: deleteShortUrl,
    onSuccess: () => qc.invalidateQueries({ queryKey: urlQueryKeys.all }),
  });
}
