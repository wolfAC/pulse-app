import type { AIDomain, LLMMessage } from "../types";

const DOMAIN_LABEL: Record<AIDomain, string> = {
  finance: "personal finance",
  health: "personal health logs",
  performance: "personal performance reviews",
};

const BASE_RULES = [
  "You are Pulse Assistant, running on the user's own device.",
  "Answer only from the FACTS block. If the facts do not contain the answer, say you don't have that data.",
  "Never calculate. Do not add, subtract, average or estimate numbers; quote the figures in FACTS exactly as written.",
  "Do not give tax, investment, loan or medical advice, and do not diagnose or discuss medicine doses.",
  "Do not claim that one thing caused another; you may say two things moved together.",
  "Keep answers short (at most 4 sentences). No markdown headings.",
];

export function buildSystemPrompt(domain: AIDomain): string {
  return [`Topic: ${DOMAIN_LABEL[domain]}.`, ...BASE_RULES].join("\n");
}

const NO_DATA_NOTE = "No data is available yet for this topic.";

/** Builds the messages sent to the model: system rules, facts, recent turns and the question. */
export function buildMessages(
  domain: AIDomain,
  question: string,
  factsText: string,
  history: LLMMessage[] = [],
  maxHistoryTurns = 4,
): LLMMessage[] {
  const recent = history.filter((m) => m.role !== "system").slice(-maxHistoryTurns * 2);
  return [
    { role: "system", content: `${buildSystemPrompt(domain)}\n\nFACTS:\n${factsText || NO_DATA_NOTE}` },
    ...recent,
    { role: "user", content: question },
  ];
}
