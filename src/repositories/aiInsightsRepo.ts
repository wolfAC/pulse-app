import type { AIInsight } from "@/db/types";
import { typedDb } from "../db/dexie";

/** `insightType` of the AI-written summaries; the rule-based insights use other types. */
export const NARRATIVE_TYPE = "ai_narrative";

export type NarrativeModule = Extract<AIInsight["category"], "finance" | "health" | "performance" | "habits" | "goals">;

/** `insightType` of the model's pick of the insights that matter most today. */
export const FOCUS_TYPE = "ai_focus";

/** The model's pick: the insight texts in the order it chose, and the pool it chose from. */
export interface FocusPick {
  signature: string;
  texts: string[];
  createdAt: number;
}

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

  /** The stored pick, or null when there is none or it cannot be read. */
  async getFocus(userEmail: string): Promise<FocusPick | null> {
    const row = await typedDb.aiInsightsCache.get(`${FOCUS_TYPE}_${userEmail}`);
    if (!row) return null;
    try {
      const parsed = JSON.parse(row.content) as { signature?: unknown; texts?: unknown };
      if (typeof parsed.signature !== "string" || !Array.isArray(parsed.texts) || !parsed.texts.every((t) => typeof t === "string")) return null;
      return { signature: parsed.signature, texts: parsed.texts as string[], createdAt: row.createdAt };
    } catch {
      return null;
    }
  },

  async saveFocus(input: { userEmail: string; signature: string; texts: string[] }): Promise<void> {
    if (input.texts.length === 0) throw new Error("A pick needs at least one insight.");
    await typedDb.aiInsightsCache.put({
      id: `${FOCUS_TYPE}_${input.userEmail}`,
      userEmail: input.userEmail,
      insightType: FOCUS_TYPE,
      content: JSON.stringify({ signature: input.signature, texts: input.texts }),
      severity: "low",
      category: "performance",
      createdAt: Date.now(),
    });
  },
};
