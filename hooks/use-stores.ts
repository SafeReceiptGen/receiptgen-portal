/**
 * useStores — fetches the authenticated user's stores from the API.
 * Uses TanStack Query for caching and state management.
 */
import { useQuery } from "@tanstack/react-query";
import { storesQueryOptions } from "@/lib/queries/stores";

export function useStores(isAuthenticated: boolean) {
  const { data, isPending, error, isError, refetch } = useQuery({
    ...storesQueryOptions,
    enabled: isAuthenticated,
  });

  return {
    stores: data ?? [],
    // isPending stays true on the server and on the first client render
    // until cached or fetched stores are available, which keeps SSR markup stable.
    isLoading: isAuthenticated && isPending,
    isError,
    refetch,
    error: error instanceof Error ? error.message : null,
  };
}
