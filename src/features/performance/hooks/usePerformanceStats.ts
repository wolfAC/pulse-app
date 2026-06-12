import { typedDb } from "@/db/dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { PerformanceAnalytics } from "@/lib/analytics/types";
import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";
import { useEffect } from "react";

export function usePerformanceStats(userEmail?: string) {
  const stats = useLiveQuery(async () => {
    if (!userEmail) return null;

    // Look up this module's entry by its deterministic id — several modules
    // share the same `period`, so filtering by period returns the wrong one.
    const cacheEntry = await typedDb.analyticsCache.get(`per_${userEmail}`);

    return cacheEntry?.data as PerformanceAnalytics | undefined;
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail) return;

    const checkRefresh = async () => {
      const cacheEntry = await typedDb.analyticsCache.get(`per_${userEmail}`);

      const isStale = !cacheEntry || (Date.now() - cacheEntry.createdAt > 15 * 60 * 1000);
      if (isStale) {
        try {
          await analyticsWorkerManager.refreshStats(userEmail);
        } catch (e) {
          console.error("[usePerformanceStats] Refresh failed", e);
        }
      }
    };

    checkRefresh();
  }, [userEmail]);

  return {
    stats,
    isLoading: stats === undefined,
  };
}
