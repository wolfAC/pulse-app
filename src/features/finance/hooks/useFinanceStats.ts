import { FinanceAnalytics } from "@/lib/analytics/types";
import { useAnalyticsEntry } from "@/lib/analytics/useAnalyticsEntry";

/** Cached finance analytics; recomputed by the worker when missing or stale. */
export function useFinanceStats(userEmail?: string) {
  return useAnalyticsEntry<FinanceAnalytics>("fin", userEmail, { refreshIfStale: true });
}
