import { typedDb } from "@/db/dexie";
import { useLiveQuery } from "dexie-react-hooks";
import { HealthAnalytics } from "@/lib/analytics/types";
import { analyticsWorkerManager } from "@/lib/analytics/analytics-worker-manager";
import { useEffect } from "react";
import { AnalyticsCache } from "@/db/types";

export function useHealthStats(userEmail?: string) {
  const stats = useLiveQuery(async () => {
    if (!userEmail) return null;

    const cacheEntry = await typedDb.analyticsCache
      .where("period").equals("daily")
      .filter((c: AnalyticsCache) => c.userEmail === userEmail)
      .first();

    return cacheEntry?.data as HealthAnalytics | undefined;
  }, [userEmail]);

  useEffect(() => {
    if (!userEmail) return;

    const checkRefresh = async () => {
      const cacheEntry = await typedDb.analyticsCache
        .where("period").equals("daily")
        .filter((c: AnalyticsCache) => c.userEmail === userEmail)
        .first();

      const isStale = !cacheEntry || (Date.now() - cacheEntry.createdAt > 15 * 60 * 1000);
      if (isStale) {
        try {
          await analyticsWorkerManager.refreshStats(userEmail);
        } catch (e) {
          console.error("[useHealthStats] Refresh failed", e);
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
