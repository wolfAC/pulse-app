import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { learningPlanRepo } from "@/repositories/learningPlanRepo";

import type { LearningPlan } from "../types/plan";

// Read-only query hooks for learning plans. Writes live in ./plan-mutations.ts and invalidate `keys.learning.all`.

/** The signed-in user's plans, newest change first; `undefined` while loading. */
export function useLearningPlans(userEmail: string | undefined): LearningPlan[] | undefined {
  return useQuery({
    queryKey: keys.learning.plans(userEmail ?? ""),
    queryFn: () => learningPlanRepo.getAll(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
  }).data;
}

export function useLearningPlan(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.learning.planDetail(id ?? ""),
    queryFn: async () => (await learningPlanRepo.getById(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { plan: query.data ?? undefined, isLoading: query.isPending && !!id, error: query.error };
}
