import { toLocalDateKey } from "@/utils/date-key";

/** One review per user, context, period and local day. */
export function generateReviewKey(review: {
  userEmail: string;
  context?: "work" | "personal";
  period: string;
  createdAt: number;
}): string {
  return [review.userEmail, review.context ?? "work", review.period, toLocalDateKey(review.createdAt)].join("_");
}
