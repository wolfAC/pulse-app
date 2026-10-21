import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { analyticsRepo } from "@/repositories/analyticsRepo";

import { analyticsWorkerManager } from "./analytics-worker-manager";

const STALE_AFTER_MS = 15 * 60 * 1000;

export type AnalyticsPrefix = "fin" | "hel" | "hab" | "gol" | "per" | "lea";

/**
 * Reads one module's cached analytics (`<prefix>_<email>`). Optionally asks the worker manager
 * to recompute when the entry is missing or older than 15 minutes; the worker's cache write is
 * picked up by DexieInvalidationBridge.
 *
 * Keeps the legacy contract: `stats` is null without an email, undefined until computed,
 * and `isLoading` stays true until the entry exists.
 */
export function useAnalyticsEntry<T>(
  prefix: AnalyticsPrefix,
  userEmail: string | null | undefined,
  { refreshIfStale = false }: { refreshIfStale?: boolean } = {},
) {
  const id = `${prefix}_${userEmail ?? ""}`;
  const query = useQuery({
    queryKey: keys.analytics.entry(id),
    queryFn: () => analyticsRepo.getEntry(id),
    enabled: !!userEmail,
    ...localQueryOptions,
  });

  useEffect(() => {
    if (!refreshIfStale || !userEmail) return;
    analyticsRepo
      .getEntry(id)
      .then((entry) => {
        if (!entry || Date.now() - entry.createdAt > STALE_AFTER_MS) {
          return analyticsWorkerManager.refreshStats(userEmail);
        }
      })
      .catch((e) => console.error(`[useAnalyticsEntry:${prefix}] Refresh failed`, e));
  }, [id, prefix, refreshIfStale, userEmail]);

  if (!userEmail) return { stats: null, isLoading: false };
  const stats = (query.data?.data as T | undefined) ?? undefined;
  return { stats, isLoading: stats === undefined };
}
