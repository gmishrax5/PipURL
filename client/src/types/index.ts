import type { QueryClient } from '@tanstack/react-query';
import type { AppStore } from '../store/store';

export interface User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

export interface ShortUrlItem {
  readonly id: string;
  readonly full_url: string;
  readonly short_code: string;
  readonly short_url: string;
  readonly clicks: number;
  readonly createdAt?: string;
}

export type UrlSortMode = 'newest' | 'clicks';

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface UserUrlsSummary {
  readonly totalLinks: number;
  readonly totalClicks: number;
  readonly topLink: ShortUrlItem | null;
}

export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

export interface RegisterPayload {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export interface CreateShortUrlInput {
  readonly url: string;
  readonly slug?: string;
}

export interface LoginResponse {
  readonly success: true;
  readonly message: string;
  readonly user: User;
}

export interface AuthMessageResponse {
  readonly success: true;
  readonly message: string;
}

export interface CurrentUserResponse {
  readonly success: true;
  readonly user: User;
}

export interface CreateShortUrlResponse {
  readonly shortUrl: string;
}

export interface UserUrlsResponse {
  readonly success: true;
  readonly urls: ShortUrlItem[];
  readonly pagination: PaginationMeta;
  readonly summary?: UserUrlsSummary;
}

export interface RouterContext {
  readonly store: AppStore;
  readonly queryClient: QueryClient;
}
