import { useLiveQuery } from "dexie-react-hooks";
import { typedDb } from "@/db/dexie";
import { AnalyticsResult, FinanceAnalytics, HealthAnalytics, HabitsAnalytics, GoalsAnalytics, PerformanceAnalytics } from "@/lib/analytics/types";

export function useAnalytics(userEmail?: string) {
  const data = useLiveQuery(async () => {
    if (!userEmail) return null;

    const allCache = await typedDb.analyticsCache.where("userEmail").equals(userEmail).toArray();

    const getByPrefix = (prefix: string) => allCache.find(c => c.id.startsWith(prefix))?.data;

    return {
      finance: getByPrefix("fin_") as FinanceAnalytics | undefined,
      health: getByPrefix("hel_") as HealthAnalytics | undefined,
      habits: getByPrefix("hab_") as HabitsAnalytics | undefined,
      goals: getByPrefix("gol_") as GoalsAnalytics | undefined,
      performance: getByPrefix("per_") as PerformanceAnalytics | undefined,
      updatedAt: allCache.length > 0 ? Math.max(...allCache.map(c => c.createdAt)) : 0,
    } as AnalyticsResult;
  }, [userEmail]);

  return {
    result: data,
    isLoading: data === null,
  };
}
