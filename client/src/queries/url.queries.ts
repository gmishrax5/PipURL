import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createShortUrl, deleteShortUrl, getMyShortUrls } from '../api/shortUrlApi';
import type { UrlSortMode } from '../types';

export interface MyUrlsQueryParams {
  readonly page?: number;
  readonly sort?: UrlSortMode;
  readonly search?: string;
}

export const urlQueryKeys = {
  all: ['urls'] as const,
  mine: (page = 1, sort: UrlSortMode = 'newest', search = '') =>
    ['urls', 'mine', { page, sort, search }] as const,
};

export function myUrlsQueryOptions({
  page = 1,
  sort = 'newest',
  search = '',
}: MyUrlsQueryParams = {}) {
  const normalizedSearch = search.trim();
  return queryOptions({
    queryKey: urlQueryKeys.mine(page, sort, normalizedSearch),
    queryFn: () => getMyShortUrls({ page, sort, search: normalizedSearch }),
    staleTime: 30 * 1000,
    placeholderData: (previousData) => previousData,
    // Refresh click counts automatically when returning to the Dashboard tab
    refetchOnWindowFocus: true,
  });
}

// Query hook for reading paginated, sorted, and filtered links on DashboardPage
export function useMyUrlsQuery(params: MyUrlsQueryParams = {}) {
  return useQuery(myUrlsQueryOptions(params));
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
