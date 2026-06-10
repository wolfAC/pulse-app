import { useLiveQuery } from "dexie-react-hooks";
import { typedDb } from "@/db/dexie";
import { AnalyticsResult, FinanceAnalytics, HealthAnalytics, HabitsAnalytics, GoalsAnalytics, PerformanceAnalytics } from "@/lib/analytics/types";
import { AnalyticsCache } from "@/db/types";

export function useAnalytics(userEmail?: string) {
  const data = useLiveQuery(async () => {
    if (!userEmail) return null;

    const [fin, hel, hab, gol, per] = await Promise.all([
      typedDb.analyticsCache.where("period").equals("monthly").filter((c: AnalyticsCache) => c.userEmail === userEmail).first(),
      typedDb.analyticsCache.where("period").equals("daily").filter((c: AnalyticsCache) => c.userEmail === userEmail).first(), // Health
      typedDb.analyticsCache.where("period").equals("daily").filter((c: AnalyticsCache) => c.userEmail === userEmail).first(), // Habits - this is problematic because both are daily.
      typedDb.analyticsCache.where("period").equals("monthly").filter((c: AnalyticsCache) => c.userEmail === userEmail).first(), // Goals
      typedDb.analyticsCache.where("period").equals("monthly").filter((c: AnalyticsCache) => c.userEmail === userEmail).first(), // Perf
    ]);

    // Fix: In AnalyticsWorkerManager, I used specific IDs like `fin_${userEmail}`.
    // I should use those instead of just filtering by period.

    // Let's just fetch all and group them by the ID prefix.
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
