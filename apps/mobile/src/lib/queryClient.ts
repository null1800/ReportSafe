import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retry once on failure (network glitches on mobile)
      retry: 1,
      // Keep data fresh for 60 s, background-refetch after 30 s stale
      staleTime: 30_000,
      gcTime: 5 * 60_000,
    },
    mutations: {
      retry: 0,
    },
  },
});
