import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { aiMemoryRepo } from "@/repositories/aiMemoryRepo";

// Read-only query hooks. Writes live in ./mutations.ts and invalidate `keys.ai.all`.

export function useAIMemory(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.ai.memory(userEmail ?? ""),
    queryFn: () => aiMemoryRepo.getAll(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { entries: query.data ?? [], isLoading: query.isPending && !!userEmail };
}
