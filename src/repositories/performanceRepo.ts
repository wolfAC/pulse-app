import { Review } from "@/db/types";
import { typedDb } from "../db/dexie";
import { generateId } from "../lib/utils";
import { generateReviewKey } from "../lib/validation/duplicate-checks/review.validator";

/**
 * Performance Repository
 * Handles performance reviews and metrics.
 */
export const performanceRepo = {
  /** Newest first. The database returns them by id, which is random. */
  async getReviews(userEmail?: string): Promise<Review[]> {
    const reviews = userEmail ? typedDb.reviews.where("userEmail").equals(userEmail) : typedDb.reviews.toCollection();
    const kept = await reviews.filter((r) => !r.deleted).toArray();
    return kept.sort((a, b) => b.createdAt - a.createdAt);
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

    const reviewKey = generateReviewKey({
      userEmail: review.userEmail as string,
      context: review.context as Review["context"],
      period: review.period as string,
      createdAt: (review.createdAt as number) || now,
    });

    const existing = await typedDb.reviews
      .where("reviewKey")
      .equals(reviewKey)
      .filter((r) => !r.deleted)
      .first();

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
    const current = await typedDb.reviews.get(id);
    if (!current) return false;
    const updated = await typedDb.reviews.update(id, {
      ...updates,
      reviewKey: generateReviewKey({ ...current, ...updates }),
      updatedAt: Date.now(),
    });
    return updated > 0;
  },

  /** Soft delete, so Drive sync carries the deletion instead of bringing the review back. */
  async deleteReview(id: string): Promise<void> {
    const now = Date.now();
    await typedDb.reviews.update(id, { deleted: true, deletedAt: now, updatedAt: now });
  },

  async clearReviews(): Promise<void> {
    return await typedDb.reviews.clear();
  },
};
