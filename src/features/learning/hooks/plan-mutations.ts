import { useMutation, useQueryClient } from "@tanstack/react-query";

import { keys } from "@/lib/query/keys";
import { learningPlanRepo } from "@/repositories/learningPlanRepo";

import type { PlanPhase, PlanStatus } from "../types/plan";

// Mutation hooks: call the repo, then invalidate. No toasts here; the page owns feedback.

type CreatePlanInput = Parameters<typeof learningPlanRepo.create>[0];

function useInvalidateLearning() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.learning.all });
}

export function useCreateLearningPlan() {
  const invalidate = useInvalidateLearning();
  return useMutation({ mutationFn: (input: CreatePlanInput) => learningPlanRepo.create(input), onSuccess: invalidate });
}

export function useSetPlanStepDone() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: ({ planId, stepId, done }: { planId: string; stepId: string; done: boolean }) => learningPlanRepo.setStepDone(planId, stepId, done),
    onSuccess: invalidate,
  });
}

export function useLinkPlanStep() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: ({ planId, stepId, learningItemId }: { planId: string; stepId: string; learningItemId: string | undefined }) =>
      learningPlanRepo.linkStep(planId, stepId, learningItemId),
    onSuccess: invalidate,
  });
}

export function useReplacePlanPhases() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: ({ planId, phases }: { planId: string; phases: PlanPhase[] }) => learningPlanRepo.replacePhases(planId, phases),
    onSuccess: invalidate,
  });
}

export function useSetPlanStatus() {
  const invalidate = useInvalidateLearning();
  return useMutation({
    mutationFn: ({ planId, status }: { planId: string; status: PlanStatus }) => learningPlanRepo.setStatus(planId, status),
    onSuccess: invalidate,
  });
}

export function useDeleteLearningPlan() {
  const invalidate = useInvalidateLearning();
  return useMutation({ mutationFn: (id: string) => learningPlanRepo.softDelete(id), onSuccess: invalidate });
}
