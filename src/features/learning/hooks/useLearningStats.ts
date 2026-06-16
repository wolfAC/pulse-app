import { useLiveQuery } from "dexie-react-hooks";
import { typedDb } from "@/db/dexie";
import { LearningAnalytics } from "@/lib/analytics/types";

export function useLearningStats(userEmail: string | null | undefined): LearningAnalytics | undefined {
  return useLiveQuery(
    () =>
      userEmail
        ? typedDb.analyticsCache
            .get(`lea_${userEmail}`)
            .then((entry) => entry?.data as LearningAnalytics | undefined)
        : undefined,
    [userEmail],
  );
}
