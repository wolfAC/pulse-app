import { QueryClient } from "@tanstack/react-query";

/** Dexie-backed queries override staleTime/networkMode per query (see feature hooks). */
export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 24 * 60 * 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

/** Shared options for queries backed by the local Dexie database. */
export const localQueryOptions = {
  staleTime: Infinity,
  networkMode: "always",
} as const;
