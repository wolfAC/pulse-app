import { PerformanceAnalytics } from "@/lib/analytics/types";
import { useAnalyticsEntry } from "@/lib/analytics/useAnalyticsEntry";

/** Cached performance analytics; recomputed by the worker when missing or stale. */
export function usePerformanceStats(userEmail?: string) {
  return useAnalyticsEntry<PerformanceAnalytics>("per", userEmail, { refreshIfStale: true });
}
