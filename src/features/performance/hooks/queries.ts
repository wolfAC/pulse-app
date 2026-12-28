import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { performanceRepo } from "@/repositories/performanceRepo";
import { workHistoryRepo } from "@/repositories/workHistoryRepo";

import { PerformanceOptions, Review } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.performance.all`.

export function usePerformance({ userEmail }: PerformanceOptions = {}) {
  const query = useQuery({
    queryKey: keys.performance.list(userEmail ?? ""),
    queryFn: () => performanceRepo.getReviews(userEmail),
    ...localQueryOptions,
  });
  return { reviews: (query.data ?? []) as Review[], isLoading: query.isPending };
}

export function useReview(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.performance.detail(id ?? ""),
    queryFn: async () => (await performanceRepo.getReview(id as string)) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { review: (query.data ?? undefined) as Review | undefined, isLoading: query.isPending };
}

export function useWorkDays(userEmail?: string) {
  const query = useQuery({
    queryKey: keys.performance.work(userEmail ?? ""),
    queryFn: () => workHistoryRepo.getDays(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { days: query.data ?? [], isLoading: query.isPending };
}
