import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

const NON_RETRYABLE_STATUSES = new Set([400, 401, 403, 404, 409, 422, 429]);

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      gcTime: 5 * 60_000,
      // WebSocket pushes live updates, so window-focus refetches only waste mobile bandwidth
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && NON_RETRYABLE_STATUSES.has(error.status)) {
          return false;
        }
        return failureCount < 2;
      },
    },
  },
});

export const queryKeys = {
  health: ['health'] as const,
  matches: ['matches'] as const,
  match: (id: string) => ['match', id] as const,
  balls: (id: string) => ['balls', id] as const,
  scorecard: (id: string) => ['scorecard', id] as const,
  leaderboard: (id: string) => ['leaderboard', id] as const,
  myPredictions: (id: string, userId: string | null) =>
    ['predictions', id, userId ?? 'anon'] as const,
  chat: (id: string, limit?: number) =>
    limit !== undefined ? (['chat', id, limit] as const) : (['chat', id] as const),
};
