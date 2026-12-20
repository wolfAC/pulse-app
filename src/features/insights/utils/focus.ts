import type { LLMMessage } from "../../ai/types";
import type { AnalyticsResult } from "../../../lib/analytics/types";

/** The dashboard topics, in the order insights are listed. */
export const INSIGHT_MODULES = ["finance", "health", "habits", "goals", "performance"] as const;
export type InsightModule = (typeof INSIGHT_MODULES)[number];

/** How many insights the "focus" strip shows. */
export const FOCUS_SIZE = 3;

export interface InsightCandidate {
  module: InsightModule;
  text: string;
}

/** Words that make an insight read as a warning (shown with an amber dot). */
export const WARNING_KEYWORDS = ["over budget", "negative", "at risk", "overdue", "below", "missed", "no workouts", "down"];

export const isWarning = (text: string): boolean => WARNING_KEYWORDS.some((kw) => text.toLowerCase().includes(kw));

/** Every insight the analytics worker wrote, tagged with its topic. Malformed entries are skipped. */
export function collectCandidates(result: Partial<Pick<AnalyticsResult, InsightModule>> | null | undefined): InsightCandidate[] {
  const out: InsightCandidate[] = [];
  for (const module of INSIGHT_MODULES) {
    for (const raw of result?.[module]?.insights ?? []) {
      const text = typeof raw === "string" ? raw.trim() : "";
      if (text && !out.some((c) => c.text === text)) out.push({ module, text });
    }
  }
  return out;
}

/** Code's own idea of urgency: broken things first, warnings next, plain notes, then good news. */
export function urgency(text: string): number {
  if (/at risk|overdue|over budget|negative|exceeds|missed/i.test(text)) return 3;
  if (isWarning(text)) return 2;
  if (/\b(up|great|improv\w*)\b/i.test(text)) return 0;
  return 1;
}

/** Most urgent first; insights of equal urgency keep their original order. */
export function rankByUrgency(candidates: readonly InsightCandidate[]): InsightCandidate[] {
  return candidates
    .map((c, i) => ({ c, i }))
    .sort((a, b) => urgency(b.c.text) - urgency(a.c.text) || a.i - b.i)
    .map((x) => x.c);
}

/** Identifies the set of insights a pick was made from; a pick for a different set is ignored. */
export function candidateSignature(candidates: readonly InsightCandidate[]): string {
  const joined = candidates
    .map((c) => `${c.module}:${c.text}`)
    .sort()
    .join("|");
  let hash = 5381;
  for (let i = 0; i < joined.length; i++) hash = ((hash << 5) + hash + joined.charCodeAt(i)) | 0;
  return `${candidates.length}.${(hash >>> 0).toString(36)}`;
}

/** What the model is asked: choose, never write. Its answer is a list of numbers that code checks. */
export function focusMessages(candidates: readonly InsightCandidate[]): LLMMessage[] {
  const list = candidates.map((c, i) => `${i + 1}. [${c.module}] ${c.text}`).join("\n");
  return [
    {
      role: "system",
      content:
        `You help a person decide what to look at first. Below is a numbered list of notes about their money, health, habits and goals. ` +
        `Choose the ${FOCUS_SIZE} that most need their attention today, most important first. ` +
        `Problems and things that are slipping matter more than good news. Reply only with JSON like {"top":[2,5,1]}. Do not explain.`,
    },
    { role: "user", content: list },
  ];
}

/** Grammar for llama.cpp: a short list of 1 or 2 digit numbers, nothing else. */
export const FOCUS_GRAMMAR = `root ::= "{\\"top\\":[" n ("," n)? ("," n)? "]}"\nn ::= [1-9] [0-9]?`;

/** JSON Schema for WebLLM, the same shape. */
export function focusJsonSchema(count: number): string {
  return JSON.stringify({
    type: "object",
    properties: { top: { type: "array", items: { type: "integer", minimum: 1, maximum: Math.max(1, count) }, minItems: 1, maxItems: FOCUS_SIZE } },
    required: ["top"],
    additionalProperties: false,
  });
}

/** Reads the model's reply into zero-based positions. Anything out of range or repeated is dropped; null if nothing is left. */
export function parseFocusReply(text: string, count: number): number[] | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[0]);
  } catch {
    return null;
  }
  const top = (parsed as { top?: unknown })?.top;
  if (!Array.isArray(top)) return null;
  const picked: number[] = [];
  for (const n of top) {
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > count) continue;
    if (!picked.includes(n - 1)) picked.push(n - 1);
    if (picked.length === FOCUS_SIZE) break;
  }
  return picked.length ? picked : null;
}

export interface FocusResult {
  items: InsightCandidate[];
  /** "model" when the on-device model chose and ordered them, "rules" when code ordered them by urgency. */
  source: "model" | "rules";
}

/**
 * The insights to put first. The model's pick is used only if it was made from exactly today's set
 * and every insight it names is still there; otherwise code orders them by urgency.
 */
export function pickFocus(candidates: readonly InsightCandidate[], pick: { signature: string; texts: string[] } | null | undefined): FocusResult {
  if (pick && pick.signature === candidateSignature(candidates)) {
    const chosen = pick.texts.map((t) => candidates.find((c) => c.text === t));
    if (chosen.length > 0 && chosen.every((c): c is InsightCandidate => !!c)) return { items: chosen.slice(0, FOCUS_SIZE), source: "model" };
  }
  return { items: rankByUrgency(candidates).slice(0, FOCUS_SIZE), source: "rules" };
}
