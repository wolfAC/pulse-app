import { useLiveQuery } from 'dexie-react-hooks';
import { performanceRepo } from '../repositories/performanceRepo';
import { Review } from '../lib/types/db';
import { typedDb } from '../db/dexie';

interface PerformanceOptions {
  userEmail?: string;
}

export function usePerformance({ userEmail }: PerformanceOptions = {}) {
  const reviews = useLiveQuery(
    async () => {
      return await performanceRepo.getReviews(userEmail);
    },
    [userEmail]
  );

  return {
    reviews: (reviews || []) as Review[],
    isLoading: reviews === undefined,
  };
}

export function useReview(id: string | undefined) {
  const review = useLiveQuery(
    async () => {
      if (!id) return null;
      return await typedDb.reviews.get(id);
    },
    [id]
  );

  return {
    review: review as Review | undefined,
    isLoading: review === undefined,
  };
}
