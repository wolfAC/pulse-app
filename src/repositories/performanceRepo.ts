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
        .filter((r) => !r.deleted)
        .toArray();
    }
    return await typedDb.reviews.filter((r) => !r.deleted).toArray();
  },

  async getReview(id: string): Promise<Review | undefined> {
    const review = await typedDb.reviews.get(id);
    return review && !review.deleted ? review : undefined;
  },

  async createReview(
    review: Omit<Review, "id" | "createdAt" | "updatedAt" | "deleted" | "sourceDevice" | "syncVersion">,
  ): Promise<{ id: string, isDuplicate: boolean }> {
    const id = generateId();
    const now = Date.now();

    const { generateReviewKey } = await import("@/lib/validation/duplicate-checks/review.validator");
    const reviewKey = generateReviewKey(review.period as string, new Date((review.createdAt as number) || now).toISOString().split("T")[0]);

    const existing = await typedDb.reviews.where("reviewKey").equals(reviewKey).first();

    if (existing) {
      // Upsert strategy: update existing record instead of inserting duplicate
      await typedDb.reviews.update(existing.id, {
        ...review,
        updatedAt: now,
      });
      return { id: existing.id, isDuplicate: true };
    }

    await typedDb.reviews.add({
      ...review,
      id,
      reviewKey,
      createdAt: review.createdAt || now,
      updatedAt: now,
      deleted: false,
      sourceDevice: "web",
      syncVersion: 1,
    } as Review);
    return { id, isDuplicate: false };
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
