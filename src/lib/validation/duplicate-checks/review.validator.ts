import { typedDb } from "@/db/dexie";

export function generateReviewKey(period: string, date: string): string {
  return `${period}_${date}`;
}

export async function isDuplicateReview(key: string): Promise<boolean> {
  const existing = await typedDb.reviews
    .where("reviewKey")
    .eq(key)
    .first();

  return !!existing;
}
