import { typedDb } from "@/db/dexie";
import { firestoreUtils } from "@/lib/firebase/firestore";
import { auth } from "@/lib/firebase/auth";
import { PremiumCache } from "@/db/types";

export const premiumService = {
  /**
   * Sync premium status from Firestore to Dexie
   * @returns The current premium status
   */
  async syncPremiumStatus(): Promise<{
    isPremium: boolean;
    planId: string | null;
    purchasedAt: number | null;
  }> {
    const user = auth.currentUser;
    if (!user) return { isPremium: false, planId: null, purchasedAt: null };

    try {
      const profile = await firestoreUtils.getUserProfile(user.uid);

      const premiumStatus = {
        isPremium: !!profile?.premium,
        planId: profile?.premiumPlan || null,
        purchasedAt: profile?.purchasedAt || null,
      };

      // Cache in Dexie
      await typedDb.premiumCache.put({
        id: "current",
        ...premiumStatus,
        lastCheckedAt: Date.now(),
      });

      return premiumStatus;
    } catch (error) {
      console.error("Error syncing premium status:", error);

      // Fallback to cache if Firestore fails
      const cached = await typedDb.premiumCache.get("current");
      if (cached) {
        return {
          isPremium: cached.isPremium,
          planId: cached.planId,
          purchasedAt: cached.purchasedAt,
        };
      }

      return { isPremium: false, planId: null, purchasedAt: null };
    }
  },

  /**
   * Get premium status from local cache (fast)
   */
  async getCachedStatus(): Promise<PremiumCache | null> {
    return (await typedDb.premiumCache.get("current")) ?? null;
  },

  /**
   * Force update the premium status in Dexie (used after successful payment)
   */
  async updateLocalPremiumStatus(status: {
    isPremium: boolean;
    planId: string | null;
    purchasedAt: number | null;
  }) {
    await typedDb.premiumCache.put({
      id: "current",
      ...status,
      lastCheckedAt: Date.now(),
    });
  },
};
