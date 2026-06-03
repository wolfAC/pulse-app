import { Review } from "@/db/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";

/**
 * Performance Repository
 * Handles performance reviews and metrics.
 */
export const performanceRepo = {
  async getReviews(userEmail?: string): Promise<Review[]> {
    if (userEmail) {
      return await typedDb.reviews
        .where("userEmail")
        .equals(userEmail)
        .toArray();
    }
    return await typedDb.reviews.toArray();
  },

  async createReview(
    review: Omit<Review, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<string> {
    const id = generateId();
    const now = new Date().toISOString();
    await typedDb.reviews.add({
      ...review,
      id,
      createdAt: (review.createdAt as string) || now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as Review);
    return id;
  },

  async updateReview(id: string, updates: Partial<Review>): Promise<boolean> {
    const updated = await typedDb.reviews.update(id, {
      ...updates,
    });
    return updated > 0;
  },

  async deleteReview(id: string): Promise<void> {
    return await typedDb.reviews.delete(id);
  },

  async clearReviews(): Promise<void> {
    return await typedDb.reviews.clear();
  },
};
