import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { learningRepo } from "@/repositories/learningRepo";

import { LearningItem } from "../types";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.learning.all`.

/** All learning items; `undefined` while loading. */
export function useLearningItems(): LearningItem[] | undefined {
  return useQuery({
    queryKey: keys.learning.items,
    queryFn: () => learningRepo.getAll() as Promise<LearningItem[]>,
    ...localQueryOptions,
  }).data;
}

export function useLearningItem(id: string | undefined) {
  const query = useQuery({
    queryKey: keys.learning.detail(id ?? ""),
    queryFn: async () => ((await learningRepo.getById(id as string)) as LearningItem | undefined) ?? null,
    enabled: !!id,
    ...localQueryOptions,
  });
  return { item: query.data ?? undefined, isLoading: query.isPending, error: query.error };
}
