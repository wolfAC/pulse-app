import { typedDb } from "@/db/dexie";
import { db as firebaseDb } from "@/lib/firebase/firebase";
import { PremiumPricing, PricingPlan } from "../types";
import { collection, getDocs } from "firebase/firestore";

const PRICING_COLLECTION = "pricing";

export const pricingService = {
  async getPricing(): Promise<PremiumPricing> {
    // 1. Try to get from local cache first for instant load
    const cached = await typedDb.pricingCache.get("current");

    try {
      // 2. Fetch all documents from the "pricing" collection
      const pricingCol = collection(firebaseDb, PRICING_COLLECTION);
      const querySnapshot = await getDocs(pricingCol);

      if (!querySnapshot.empty) {
        const plans: Record<string, PricingPlan> = {};
        let mostRecentUpdate = new Date(0).toISOString();

        querySnapshot.forEach((docSnap) => {
          const data = docSnap.data() as PricingPlan & { updatedAt?: string };
          plans[docSnap.id] = data;
          if (data.updatedAt && data.updatedAt > mostRecentUpdate) {
            mostRecentUpdate = data.updatedAt;
          }
        });

        const finalData: PremiumPricing = {
          plans,
          updatedAt: mostRecentUpdate || new Date().toISOString(),
        };

        const timestamp = new Date().toISOString();

        // Update local cache
        await typedDb.pricingCache.put({
          id: "current",
          data: finalData,
          updatedAt: timestamp,
        });

        return finalData;
      }

      if (cached?.data) return cached.data;
      throw new Error("Pricing not found in Firestore or cache");
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Error fetching pricing:", error);
      if (cached?.data) return cached.data;
      throw error;
    }
  },

  async updateLocalCache(data: PremiumPricing) {
    await typedDb.pricingCache.put({
      id: "current",
      data,
      updatedAt: new Date().toISOString(),
    });
  },
};
