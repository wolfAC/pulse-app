import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { performanceRepo } from "@/repositories/performanceRepo";

// Mutation hooks: call the repo, then invalidate. No toasts here — the page owns feedback.

type CreateReviewInput = Parameters<typeof performanceRepo.createReview>[0];
type ReviewUpdates = Parameters<typeof performanceRepo.updateReview>[1];

function useInvalidatePerformance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.performance.all });
}

export function useCreateReview() {
  const invalidate = useInvalidatePerformance();
  return useMutation({
    mutationFn: (input: CreateReviewInput) => performanceRepo.createReview(input),
    onSuccess: invalidate,
  });
}

export function useUpdateReview() {
  const invalidate = useInvalidatePerformance();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: ReviewUpdates }) => performanceRepo.updateReview(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteReview() {
  const invalidate = useInvalidatePerformance();
  return useMutation({ mutationFn: (id: string) => performanceRepo.deleteReview(id), onSuccess: invalidate });
}
