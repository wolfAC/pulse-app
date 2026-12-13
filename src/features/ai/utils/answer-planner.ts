import { extractArithmetic } from "../calc/arithmetic";
import { DOMAIN_CONFIG } from "../constants";
import type { AIDomain, AIIntent } from "../types";
import {
  buildCrossDomainContext,
  buildDomainContext,
  crossDomainsOf,
  withCurrency,
  type AnalyticsInput,
  type DomainContext,
} from "./ai-context";
import { classifyIntent } from "./intent-router";
import { looksLikeTeaching } from "./rule-learning";
import { expandAliases, type RuleSet } from "./rules-apply";
import { answerShortcut } from "./shortcuts";
import { classifySmalltalk, smalltalkReply } from "./smalltalk";
import { isAddTransactionRequest } from "./transaction-draft";

/** How a question will be answered, decided before any model is involved. */
export type AnswerPlan =
  | { kind: "guardrail"; intent: Exclude<AIIntent, "own_data">; text: string }
  | { kind: "shortcut"; text: string }
  /** A greeting or "what can you do?", answered in code before anything else. */
  | { kind: "help"; text: string }
  | { kind: "no_data"; text: string }
  /** The user wants to log a transaction; the chat turns it into a draft they must confirm. */
  | { kind: "add_transaction" }
  /** The user is teaching a rule ("treat groceries as Food"); the chat offers a card to save it. */
  | { kind: "teach_rule" }
  /** `question` is the one to send to the model: the user's words with taught names expanded. */
  | ModelPlan
  /**
   * A calculation. With `arithmetic` it is plain maths answered in code, no model. Without it, the
   * model is asked for a calculation spec first and `model` is the plan to use if that fails.
   */
  | { kind: "calc"; arithmetic?: string; model: ModelPlan | null };

export type ModelPlan = { kind: "model"; facts: DomainContext; question: string };

export interface PlanInput {
  domain: AIDomain;
  question: string;
  analytics: AnalyticsInput | null | undefined;
  currency?: string;
  /** What the user has taught the assistant. Optional so callers without memory keep working. */
  rules?: RuleSet;
  /** True when the calculation engine is available. Off, planning behaves exactly as before. */
  calc?: boolean;
}

/** A cheap first test for "this wants arithmetic over transactions", before any model is asked. */
/** "Why" and "explain" questions want words, not a number, whatever else they mention. */
const OPEN_QUESTION = /^\s*(?:why|explain|tell me why|what caused|how come)\b/i;
const CALC_WORDS =
  /\b(average|avg|mean|per\s+(?:day|week|month)|a\s+(?:day|week|month)|percent|percentage|share|cut|reduce|raise|increase|save|compare|versus|vs|more than|less than|top|biggest|largest|most|highest|lowest|smallest|least|how many|how often|count|total|difference)\b|%/i;

const NO_DATA: Record<AIDomain, string> = {
  finance: "I don't have any finance numbers yet. Add some transactions and budgets, then ask again.",
  health: "I don't have any health numbers yet. Log some vitals or workouts, then ask again.",
  performance: "I don't have any performance numbers yet. Add a review, then ask again.",
};

/**
 * Order of preference, cheapest and safest first: refuse what must not be answered, say so when
 * there is no data, answer common questions straight from the data, and only then use the model.
 */
export function planAnswer({ domain, question: typed, analytics, currency, rules, calc }: PlanInput): AnswerPlan {
  // Taught names are expanded for answering only. Greetings, refusals and "add a transaction" look at
  // the user's own words, and the refusals look at the expanded words too, so a name cannot be used to
  // smuggle a refused question past them.
  const question = rules ? expandAliases(typed, rules.aliases).text : typed;

  // Greetings need no data and no model, so they must not be mistaken for an empty-data question.
  const smalltalk = classifySmalltalk(typed);
  if (smalltalk) return { kind: "help", text: smalltalkReply(smalltalk, domain) };

  const intent = classifyIntent(typed, domain);
  if (intent.reply && intent.intent !== "own_data") {
    return { kind: "guardrail", intent: intent.intent, text: intent.reply };
  }
  if (question !== typed) {
    const expanded = classifyIntent(question, domain);
    if (expanded.reply && expanded.intent !== "own_data") {
      return { kind: "guardrail", intent: expanded.intent, text: expanded.reply };
    }
  }

  // Before "add a transaction": "note that my salary day is the 1st" has the words of both.
  if (looksLikeTeaching(typed)) return { kind: "teach_rule" };

  if (domain === "finance" && isAddTransactionRequest(typed)) return { kind: "add_transaction" };

  // Plain arithmetic needs no data and no model ("what is 18% of 4500").
  if (calc) {
    const arithmetic = extractArithmetic(typed);
    if (arithmetic) return { kind: "calc", arithmetic, model: null };
  }

  // A question that mentions another topic gets facts from both, and always goes to the model:
  // shortcuts answer one number from one topic and would hide the comparison being asked for.
  const others = crossDomainsOf(domain, question);
  const combined = others.length ? buildCrossDomainContext(domain, others, analytics) : null;
  if (combined?.crossDomain) return { kind: "model", facts: withCurrency(combined, domain, currency), question };

  const facts = buildDomainContext(domain, analytics);
  if (!facts.hasData) return { kind: "no_data", text: NO_DATA[domain] };

  const shortcut = answerShortcut(domain, question, analytics, { currency, defaultPeriod: rules?.defaults.period });
  if (shortcut) return { kind: "shortcut", text: shortcut };
  const model: ModelPlan = { kind: "model", facts: withCurrency(facts, domain, currency), question };
  if (calc && domain === "finance" && CALC_WORDS.test(question) && !OPEN_QUESTION.test(question)) return { kind: "calc", model };
  return model;
}

/** Used when the model's numbers cannot be checked against the data: show the data itself. */
export function buildFactsFallback(domain: AIDomain, facts: DomainContext): string {
  return `I couldn't answer that reliably, so here is what I have for your ${DOMAIN_CONFIG[domain].label.toLowerCase()}:\n${facts.text}`;
}

/** Extra instruction for the single retry after a number could not be verified. */
export function buildRetryNote(unsupported: number[]): string {
  const list = unsupported.slice(0, 5).join(", ");
  return `Your previous answer used numbers that are not in FACTS (${list}). Answer again using only numbers that appear in FACTS, and do not calculate anything.`;
}
