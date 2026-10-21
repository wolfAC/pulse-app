import { HealthAnalytics } from "@/lib/analytics/types";
import { useAnalyticsEntry } from "@/lib/analytics/useAnalyticsEntry";

/** Cached health analytics; recomputed by the worker when missing or stale. */
export function useHealthStats(userEmail?: string) {
  return useAnalyticsEntry<HealthAnalytics>("hel", userEmail, { refreshIfStale: true });
}
