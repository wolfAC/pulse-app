import { db } from "@/db/dexie";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db as firebaseDb } from "@/lib/firebase/firebase"; // Wait, I used 'db' in firebase.ts
import { PremiumPricing, PricingCache } from "../types";

const PRICING_DOC_ID = "premium";
const PRICING_COLLECTION = "pricing";

export const pricingService = {
  async getPricing(): Promise<PremiumPricing> {
    // 1. Try to get from local cache first for instant load
    const cached = await db.pricingCache.get("current");

    try {
      // 2. Fetch fresh data from Firestore
      const docRef = doc(firebaseDb, PRICING_COLLECTION, PRICING_DOC_ID);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        const data = docSnap.data() as PremiumPricing;
        const timestamp = new Date().toISOString();

        // Update local cache
        await db.pricingCache.put({
          id: "current",
          data,
          updatedAt: timestamp,
        });

        return data;
      }

      if (cached?.data) return cached.data;
      throw new Error("Pricing not found in Firestore or cache");
    } catch (error) {
      console.error("Error fetching pricing:", error);
      if (cached?.data) return cached.data;
      throw error;
    }
  },

  async updateLocalCache(data: PremiumPricing) {
    await db.pricingCache.put({
      id: "current",
      data,
      updatedAt: new Date().toISOString(),
    });
  }
};
