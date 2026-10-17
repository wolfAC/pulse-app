import { LearningAnalytics } from "@/lib/analytics/types";
import { useAnalyticsEntry } from "@/lib/analytics/useAnalyticsEntry";

/** Cached learning analytics (computed by the analytics worker). */
export function useLearningStats(userEmail: string | null | undefined): LearningAnalytics | undefined {
  return useAnalyticsEntry<LearningAnalytics>("lea", userEmail).stats ?? undefined;
}
