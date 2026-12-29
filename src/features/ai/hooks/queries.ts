import { useQuery } from "@tanstack/react-query";

import { localQueryOptions } from "@/lib/query/client";
import { keys } from "@/lib/query/keys";
import { aiChatsRepo } from "@/repositories/aiChatsRepo";
import { aiInsightsRepo, type FocusPick } from "@/repositories/aiInsightsRepo";
import { aiMemoryRepo } from "@/repositories/aiMemoryRepo";
import { healthRepo } from "@/repositories/healthRepo";
import { performanceRepo } from "@/repositories/performanceRepo";
import { transactionsRepo } from "@/repositories/transactionsRepo";

import { buildCalcRows, calcWindowStart } from "../calc/rows";
import { buildHealthRows, buildReviewRows } from "../search/rows";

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

/** Saved conversations, newest first. */
export function useAIChats(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.ai.chats(userEmail ?? ""),
    queryFn: () => aiChatsRepo.getAll(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { chats: query.data ?? [], isLoading: query.isPending && !!userEmail };
}

/** The model's pick of today's most important insights, when it has made one. */
export function useAIFocus(userEmail: string | undefined) {
  const query = useQuery({
    queryKey: keys.ai.focus(userEmail ?? ""),
    queryFn: () => aiInsightsRepo.getFocus(userEmail as string),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { focus: (query.data ?? null) as FocusPick | null, isLoading: query.isPending && !!userEmail };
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

/** The health logs and reviews as slim rows, for the assistant's search. */
export function useSearchRows(userEmail: string | undefined) {
  const email = userEmail ?? "";
  const health = useQuery({
    queryKey: [...keys.health.list(email), "search"],
    queryFn: async () => buildHealthRows(...(await Promise.all([healthRepo.getEntries(email), healthRepo.getWorkouts(email)]))),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  const performance = useQuery({
    queryKey: [...keys.performance.list(email), "search"],
    queryFn: async () => buildReviewRows(await performanceRepo.getReviews(email)),
    enabled: !!userEmail,
    ...localQueryOptions,
  });
  return { health: health.data, performance: performance.data };
}
