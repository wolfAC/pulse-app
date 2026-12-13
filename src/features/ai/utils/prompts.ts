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
  "Money amounts are in the currency named in FACTS. Write that currency's symbol or code with every amount.",
  "Do not give tax, investment, loan or medical advice, and do not diagnose or discuss medicine doses.",
  "Do not claim that one thing caused another; you may say two things moved together.",
  "Keep answers short (at most 4 sentences). No markdown headings.",
];

const DOMAIN_RULES: Record<AIDomain, string[]> = {
  finance: [],
  health: [
    "Only describe what the user has logged. Never say what a reading or habit means for their body, and never name a condition.",
  ],
  performance: ["Scores and review notes are the user's own ratings and words; quote them, do not judge them."],
};

const CROSS_DOMAIN_RULE =
  "The FACTS cover more than one topic. You may say that two things moved together, but never that one caused the other.";

export function buildSystemPrompt(domain: AIDomain, crossDomain = false): string {
  return [
    `Topic: ${DOMAIN_LABEL[domain]}.`,
    ...BASE_RULES,
    ...DOMAIN_RULES[domain],
    ...(crossDomain ? [CROSS_DOMAIN_RULE] : []),
  ].join("\n");
}

const NO_DATA_NOTE = "No data is available yet for this topic.";

/** Builds the messages sent to the model: system rules, facts, recent turns and the question. */
export function buildMessages(
  domain: AIDomain,
  question: string,
  factsText: string,
  history: LLMMessage[] = [],
  maxHistoryTurns = 4,
  crossDomain = false,
  /** The USER RULES block from `buildRulesBlock`; empty when the user has taught nothing. */
  rulesBlock = "",
): LLMMessage[] {
  const recent = history.filter((m) => m.role !== "system").slice(-maxHistoryTurns * 2);
  return [
    { role: "system", content: `${buildSystemPrompt(domain, crossDomain)}${rulesBlock ? `\n\n${rulesBlock}` : ""}\n\nFACTS:\n${factsText || NO_DATA_NOTE}` },
    ...recent,
    { role: "user", content: question },
  ];
}
