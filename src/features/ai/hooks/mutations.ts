import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { AIChatRecord } from "@/db/types";
import { keys } from "@/lib/query/keys";
import { aiChatsRepo } from "@/repositories/aiChatsRepo";
import { aiInsightsRepo, type NarrativeModule } from "@/repositories/aiInsightsRepo";
import { type AIMemoryInput, aiMemoryRepo } from "@/repositories/aiMemoryRepo";
import type { RuleInput } from "../utils/rules";

// Mutation hooks: call the repo, then invalidate. No toasts here; the screen owns feedback.

function useInvalidateAI() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: keys.ai.all });
}

export function useUpsertAIMemory() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (input: AIMemoryInput) => aiMemoryRepo.upsert(input),
    onSuccess: invalidate,
  });
}

export function useImportAIRules() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: ({ userEmail, rules }: { userEmail: string; rules: RuleInput[] }) =>
      aiMemoryRepo.importMany(userEmail, rules),
    onSuccess: invalidate,
  });
}

export function useUpdateAIMemory() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: async ({ id, content }: { id: string; content: string }) => {
      const ok = await aiMemoryRepo.updateContent(id, content);
      if (!ok) throw new Error("That memory could not be updated.");
    },
    onSuccess: invalidate,
  });
}

export function useDeleteAIMemory() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (id: string) => aiMemoryRepo.remove(id),
    onSuccess: invalidate,
  });
}

export function useClearAIMemory() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (userEmail: string) => aiMemoryRepo.clearAll(userEmail),
    onSuccess: invalidate,
  });
}

export function useSaveAINarrative() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (input: { userEmail: string; module: NarrativeModule; content: string }) =>
      aiInsightsRepo.saveNarrative(input),
    onSuccess: invalidate,
  });
}

export function useSaveAIChat() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (record: AIChatRecord) => aiChatsRepo.save(record),
    onSuccess: invalidate,
  });
}

export function useDeleteAIChat() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (id: string) => aiChatsRepo.remove(id),
    onSuccess: invalidate,
  });
}

export function useClearAIChats() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (userEmail: string) => aiChatsRepo.clear(userEmail),
    onSuccess: invalidate,
  });
}

export function useSaveAIFocus() {
  const invalidate = useInvalidateAI();
  return useMutation({
    mutationFn: (input: { userEmail: string; signature: string; texts: string[] }) => aiInsightsRepo.saveFocus(input),
    onSuccess: invalidate,
  });
}
