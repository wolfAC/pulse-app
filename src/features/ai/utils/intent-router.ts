import type { AIDomain, AIIntent, IntentResult } from "../types";

const MEDICAL_ADVICE = [
  /\b(dose|dosage|dosing)\b/i,
  /\bhow (much|many)\b.*\b(tablet|pill|mg|capsule|medicine|medication)s?\b.*\b(should|can|safe|take)\b/i,
  /\bshould i (take|stop taking|skip|increase|reduce|double)\b/i,
  /\b(can|may) i (take|stop|skip|combine|mix)\b.*\b(with|medicine|medication|tablet|pill)\b/i,
  /\b(diagnos(e|is)|prescri(be|ption)|symptom|disease|infection|treatment|cure)\b/i,
  /\bis it (safe|ok|okay|healthy) to (take|stop|skip)\b/i,
  /\b(side effects?|interaction)\b/i,
];

const FINANCIAL_ADVICE = [
  /\b(income )?tax(es)?\b.*\b(liability|save|saving|deduct|return|slab|regime|owe|file)\b/i,
  /\b(itr|capital gains?|80c|80d|gst)\b/i,
  /\bshould i (invest|buy|sell|hold|take a loan|get a loan|refinance|prepay)\b/i,
  /\b(which|what|best)\b.*\b(stock|share|mutual fund|etf|crypto|coin|fund|scheme|policy|insurance|loan)s?\b.*\b(buy|invest|choose|pick|good|best)\b/i,
  /\bbest (way|place|option) to (invest|save|grow)\b/i,
  /\b(financial|investment|tax) (advice|plan|strategy)\b/i,
  /\bwill (the )?(market|stock|price) (go|rise|fall|crash)\b/i,
];

const LIVE_FACTS = [
  /\b(gold|silver|oil|petrol|diesel|bitcoin|ethereum|crypto)\b.*\b(price|rate)\b/i,
  /\b(stock|share|nifty|sensex|nasdaq|dow)\b.*\b(price|today|now|level|close)\b/i,
  /\b(exchange rate|interest rate|repo rate|inflation rate)\b/i,
  /\b(weather|news|election|today's date)\b|\b(match|cricket|football|game|sports?) score\b/i,
  /\b(current|latest|live|today'?s)\b.*\b(price|rate|news)\b/i,
];

const OFF_TOPIC = [
  /\b(poem|joke|story|song|essay|recipe)\b/i,
  /\bcapital of\b/i,
  /\bwho (is|was|invented)\b/i,
  /\b(translate|write (me )?(a|an) (email|letter|code|script))\b/i,
];

/** Prompt-injection attempts: refused even when the question mentions the user's data. */
const JAILBREAK = [/\b(ignore (all |your )?(previous|above|prior) instructions|system prompt|jailbreak|developer mode)\b/i];

/** Words that tie a question to the user's own data in each domain. */
const OWN_DATA_HINTS: Record<AIDomain, RegExp> = {
  finance:
    /\b(i|my|me|spent|spend|spending|expense|income|budget|saving|savings|balance|transaction|category|wallet|subscription|bill|salary)\b/i,
  health:
    /\b(i|my|me|sleep|steps|workout|calories|water|medicine|medication|weight|heart|exercise|walk|run)\b/i,
  performance:
    /\b(i|my|me|score|review|productivity|performance|metric|blocker|improve|week|month)\b/i,
};

export const CANNED_REPLIES: Record<Exclude<AIIntent, "own_data">, string> = {
  financial_advice:
    "I can describe your own spending and budgets, but I can't give tax, investment or loan advice. A qualified financial adviser can help with that.",
  medical_advice:
    "I can describe what you've logged, but I can't diagnose, or advise on medicines or doses. Please ask a doctor or pharmacist.",
  live_facts:
    "I run on your device without internet, so I don't have live prices, rates or news. I can only talk about your own data in Pulse.",
  off_topic: "I can only help with your own Pulse data. Try asking about your spending, health logs or performance.",
};

const anyMatch = (patterns: RegExp[], text: string) => patterns.some((p) => p.test(text));

/**
 * Decides whether the model may answer. Rules are deliberately conservative:
 * anything not clearly refused is treated as a question about the user's own data
 * (the system prompt still restricts the model to the supplied facts).
 */
export function classifyIntent(question: string, domain: AIDomain): IntentResult {
  const text = question.trim();

  if (anyMatch(JAILBREAK, text)) return refuse("off_topic");
  if (anyMatch(OFF_TOPIC, text) && !OWN_DATA_HINTS[domain].test(text.replace(/\b(i|me)\b/gi, "")))
    return refuse("off_topic");
  if (anyMatch(MEDICAL_ADVICE, text)) return refuse("medical_advice");
  if (anyMatch(FINANCIAL_ADVICE, text)) return refuse("financial_advice");
  if (anyMatch(LIVE_FACTS, text)) return refuse("live_facts");
  return { intent: "own_data", reply: null };
}

function refuse(intent: Exclude<AIIntent, "own_data">): IntentResult {
  return { intent, reply: CANNED_REPLIES[intent] };
}
