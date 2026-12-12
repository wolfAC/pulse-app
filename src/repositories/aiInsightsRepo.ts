import type { AIInsight } from "@/db/types";
import { typedDb } from "../db/dexie";

/** `insightType` of the AI-written summaries; the rule-based insights use other types. */
export const NARRATIVE_TYPE = "ai_narrative";

export type NarrativeModule = Extract<AIInsight["category"], "finance" | "health" | "performance">;

/**
 * Cache of AI-written dashboard summaries, one per module. They live in `aiInsightsCache`
 * next to the rule-based insights and are device-local (that table is not synced).
 */
export const aiInsightsRepo = {
  async getNarratives(userEmail: string): Promise<AIInsight[]> {
    return typedDb.aiInsightsCache
      .where("userEmail")
      .equals(userEmail)
      .filter((i) => i.insightType === NARRATIVE_TYPE)
      .toArray();
  },

  /** One row per user and module; a newer summary replaces the older one. */
  async saveNarrative(input: { userEmail: string; module: NarrativeModule; content: string }): Promise<void> {
    const content = input.content.trim();
    if (!content) throw new Error("A summary needs some text.");
    await typedDb.aiInsightsCache.put({
      id: `${NARRATIVE_TYPE}_${input.module}_${input.userEmail}`,
      userEmail: input.userEmail,
      insightType: NARRATIVE_TYPE,
      content,
      severity: "low",
      category: input.module,
      createdAt: Date.now(),
    });
  },
};
