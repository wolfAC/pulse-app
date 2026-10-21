import { LearningAnalytics } from "@/lib/analytics/types";
import { useAnalyticsEntry } from "@/lib/analytics/useAnalyticsEntry";

/** Cached learning analytics (computed by the analytics worker). */
export function useLearningStats(userEmail: string | null | undefined) {
  const { stats, isLoading } = useAnalyticsEntry<LearningAnalytics>("lea", userEmail);
  return { stats: stats ?? undefined, isLoading };
}
