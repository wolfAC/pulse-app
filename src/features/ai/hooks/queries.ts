import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { aiInsightsRepo } from "@/repositories/aiInsightsRepo";
import { aiMemoryRepo } from "@/repositories/aiMemoryRepo";
import { transactionsRepo } from "@/repositories/transactionsRepo";

import { buildCalcRows, calcWindowStart } from "../calc/rows";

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

export interface NarrativeEntry {
  content: string;
  createdAt: number;
}

/** The AI-written dashboard summaries by module. Empty until the assistant has written some. */
export function useAINarratives(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.ai.insights(userEmail ?? ""),
    queryFn: () => aiInsightsRepo.getNarratives(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
    select: (rows): Partial<Record<string, NarrativeEntry>> =>
      Object.fromEntries(rows.map((r) => [r.category, { content: r.content, createdAt: r.createdAt }])),
  });
  return { narratives: query.data ?? {}, isLoading: query.isPending && !!userEmail };
}

/**
 * The person's recent transactions as slim rows for the assistant's calculator (the last 24 months).
 * Kept in the query cache like any other read, so adding, importing or syncing transactions refreshes it.
 */
export function useCalcRows(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.finance.calcRows(userEmail ?? ""),
    queryFn: async () => buildCalcRows(await transactionsRepo.getActiveSince(userEmail as string, calcWindowStart(new Date()))),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { rows: query.data, isLoading: query.isPending && !!userEmail };
}
