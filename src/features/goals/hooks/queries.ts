import { useQuery } from "@tanstack/react-query";

import { Goal, SavingsGoal } from "@/db/entities";
import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { goalsRepo } from "@/repositories/goalsRepo";

import { GoalOptions } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.goals.all`.

export function useGoals({ userEmail }: GoalOptions = {}) {
  const query = useQuery({
    queryKey: keys.goals.list(userEmail ?? ""),
    queryFn: () => goalsRepo.getGoals(userEmail),
    ...localQueryOptions,
  });
  return { goals: (query.data ?? []) as Goal[], isLoading: query.isPending };
}

export function useGoal(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.goals.detail(id ?? ""),
    queryFn: () => goalsRepo.getGoal(id as string),
    enabled: !!id,
    ...localQueryOptions,
  });
  return { goal: query.data ?? undefined, isLoading: query.isPending };
}

export function useSavingsGoals({ userEmail }: GoalOptions = {}) {
  const query = useQuery({
    queryKey: keys.goals.savings(userEmail ?? ""),
    queryFn: () => goalsRepo.getSavingsGoals(userEmail),
    ...localQueryOptions,
  });
  return { goals: (query.data ?? []) as SavingsGoal[], isLoading: query.isPending };
}

export function useSavingsGoal(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.goals.savingsDetail(id ?? ""),
    queryFn: () => goalsRepo.getSavingsGoal(id as string),
    enabled: !!id,
    ...localQueryOptions,
  });
  return { goal: query.data ?? undefined, isLoading: query.isPending };
}
