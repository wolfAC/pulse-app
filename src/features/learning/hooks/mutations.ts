import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { learningRepo } from "@/repositories/learningRepo";

// Mutation hooks: call the repo, then invalidate. No toasts here — the page owns feedback.

type AddLearningInput = Parameters<typeof learningRepo.add>[0];
type LearningChanges = Parameters<typeof learningRepo.update>[1];

function useInvalidateLearning() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.learning.all });
}

export function useAddLearningItem() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: (input: AddLearningInput) => learningRepo.add(input),
    onSuccess: invalidate,
  });
}

export function useUpdateLearningItem() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: LearningChanges }) => learningRepo.update(id, changes),
    onSuccess: invalidate,
  });
}

export function useDeleteLearningItem() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: (id: string) => learningRepo.softDelete(id),
    onSuccess: invalidate,
  });
}
