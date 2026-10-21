import { useQuery } from "@tanstack/react-query";

import { AnalyticsResult, FinanceAnalytics, GoalsAnalytics, HabitsAnalytics, HealthAnalytics, PerformanceAnalytics } from "@/lib/analytics/types";
import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { analyticsRepo } from "@/repositories/analyticsRepo";

/** All cached module analytics for a user, combined. Refreshed via DexieInvalidationBridge. */
export function useAnalytics(userEmail?: string) {
  const query = useQuery({
    queryKey: keys.analytics.summary(userEmail ?? ""),
    queryFn: () => analyticsRepo.getAllForUser(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
    select: (allCache): AnalyticsResult => {
      const getByPrefix = (prefix: string) => allCache.find((c) => c.id.startsWith(prefix))?.data;
      return {
        finance: getByPrefix("fin_") as FinanceAnalytics | undefined,
        health: getByPrefix("hel_") as HealthAnalytics | undefined,
        habits: getByPrefix("hab_") as HabitsAnalytics | undefined,
        goals: getByPrefix("gol_") as GoalsAnalytics | undefined,
        performance: getByPrefix("per_") as PerformanceAnalytics | undefined,
        updatedAt: allCache.length > 0 ? Math.max(...allCache.map((c) => c.createdAt)) : 0,
      } as AnalyticsResult;
    },
  });

  // Legacy contract: `result` is null without an email; `isLoading` mirrors `result === null`.
  const result = userEmail ? query.data : null;
  return { result, isLoading: result === null };
}
