import { AnalyticsCache } from "@/db/types";
import { typedDb } from "../db/dexie";

/**
 * Analytics Repository
 * Read access to the analytics cache written by the analytics worker manager.
 */
export const analyticsRepo = {
  /** Entry id is `<module prefix>_<email>`, e.g. `fin_a@b.com`. */
  async getEntry(id: string): Promise<AnalyticsCache | null> {
    return (await typedDb.analyticsCache.get(id)) ?? null;
  },

  async getAllForUser(userEmail: string): Promise<AnalyticsCache[]> {
    return typedDb.analyticsCache.where("userEmail").equals(userEmail).toArray();
  },
};
