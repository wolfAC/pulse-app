import { useMutation, useQueryClient } from "@tanstack/react-query";

import { Goal, SavingsGoal } from "@/db/entities";
import { keys } from "@/lib/query/keys";
import { goalsRepo } from "@/repositories/goalsRepo";

import type { Goal as GoalFeatureType } from "../types";

// Mutation hooks: call the repo, then invalidate. No toasts here — the page owns feedback.

type CreateGoalInput = Parameters<typeof goalsRepo.createGoal>[0];
type CreateSavingsGoalInput = Parameters<typeof goalsRepo.createSavingsGoal>[0];

function useInvalidateGoals() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.goals.all });
}

export function useCreateGoal() {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: (input: CreateGoalInput) => goalsRepo.createGoal(input),
    onSuccess: invalidate,
  });
}

export function useUpdateGoal() {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<Goal> | Partial<GoalFeatureType> }) =>
      goalsRepo.updateGoal(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteGoal() {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: (id: string) => goalsRepo.deleteGoal(id),
    onSuccess: invalidate,
  });
}

export function useCreateSavingsGoal() {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: (input: CreateSavingsGoalInput) => goalsRepo.createSavingsGoal(input),
    onSuccess: invalidate,
  });
}

export function useUpdateSavingsGoal() {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<SavingsGoal> }) =>
      goalsRepo.updateSavingsGoal(id, updates),
    onSuccess: invalidate,
  });
}

export function useDeleteSavingsGoal() {
  const invalidate = useInvalidateGoals();
  return useMutation({
    mutationFn: (id: string) => goalsRepo.deleteSavingsGoal(id),
    onSuccess: invalidate,
  });
}
