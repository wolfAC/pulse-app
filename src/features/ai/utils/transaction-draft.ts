import { categories } from "../../finance/constants";
import { transactionSchema } from "../../../lib/validation/schemas/finance.schema";

import type { LLMMessage } from "../types";
import { aliasCategory } from "./rules-apply";

export type DraftType = "expense" | "income";
export type DraftContext = "work" | "personal";

/** A transaction the assistant has understood from the user's sentence. Nothing is saved from it until confirmed. */
export interface TransactionDraft {
  type: DraftType;
  amount: number;
  /** Empty until the category is known; the card asks the user to pick one. */
  category: string;
  counterParty?: string;
  note?: string;
  /** YYYY-MM-DD, in the user's local time. */
  date: string;
  context: DraftContext;
  /** Where the category came from, shown in the card. */
  categorySource: "memory" | "keywords" | "model" | "user" | "none";
}

export interface DraftOptions {
  /** Defaults to now; a parameter so tests do not depend on the clock. */
  now?: Date;
  /** Saved "category_rule" memories: merchant (normalised) to category. */
  rules?: Record<string, string>;
  context?: DraftContext;
  /** Taught names (word to meaning). A word that means one of the categories picks that category. */
  aliases?: Record<string, string>;
}

export type DraftResult =
  | { ok: true; draft: TransactionDraft }
  | { ok: false; reason: "no_amount"; reply: string };

const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

/** Category names the user can pick for a transaction (the same lists the add form shows). */
export function categoryOptions(type: DraftType, context: DraftContext): string[] {
  if (type === "income") return categories.income;
  return context === "work" ? categories.workExpense : categories.expense;
}

/* ------------------------------ intent ------------------------------ */

const QUESTION_WORDS = /\b(how|why|what|which|when|where|who|did|do|does|am|is|are|can|could|should)\b|\?/i;
const ADD_VERB = /\b(add|log|record|enter|create|save|put|note)\b/i;
const TX_NOUN = /\b(expense|expenses|transaction|income|payment|purchase|salary)\b/i;
const PAST_SPEND = /^\s*(i\s+|just\s+)*(spent|paid|bought|purchased|received|earned|got paid|got)\b/i;
const POLITE = /^\s*(please|can you|could you|would you)\b/i;

/**
 * True when the user is asking to log a transaction ("add expense 450 food", "I spent 200 on
 * coffee yesterday") rather than asking about their data ("how much did I spend?").
 */
export function isAddTransactionRequest(question: string): boolean {
  const text = question.trim();
  const isQuestion = QUESTION_WORDS.test(text) && !POLITE.test(text);
  if (isQuestion) return false;
  if (ADD_VERB.test(text) && TX_NOUN.test(text)) return true;
  return PAST_SPEND.test(text) && /\d/.test(text);
}

/* ---------------------------- extraction ---------------------------- */

function extractAmount(text: string): number | null {
  const withSymbol = /(?:₹|rs\.?|inr|\$|usd|€|£)\s?(\d[\d,]*(?:\.\d+)?)\s?(k)?/i.exec(text);
  const plain = withSymbol ?? /(?<![\w.-])(\d[\d,]*(?:\.\d+)?)\s?(k)?(?![\w-])/i.exec(text);
  if (!plain) return null;
  const value = Number(plain[1].replace(/,/g, ""));
  if (!Number.isFinite(value)) return null;
  return plain[2] ? value * 1000 : value;
}

const INCOME_WORDS = /\b(received|earned|salary|income|got paid|credited|refund(ed)?|bonus|reimburse(d|ment)?|freelance)\b/i;

function extractType(text: string): DraftType {
  return INCOME_WORDS.test(text) ? "income" : "expense";
}

/** Local date as YYYY-MM-DD (not UTC, so "today" is the user's today). */
export function toLocalDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function extractDate(text: string, now: Date): string {
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text);
  if (iso && !Number.isNaN(new Date(iso[1]).getTime())) return iso[1];
  const shift = (days: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    return toLocalDate(d);
  };
  if (/\bday before yesterday\b/i.test(text)) return shift(2);
  if (/\byesterday\b/i.test(text)) return shift(1);
  return toLocalDate(now);
}

const STOP_WORDS = new Set([
  "yesterday", "today", "for", "on", "using", "via", "with", "by", "in", "as", "and", "last", "this",
]);

function extractCounterParty(text: string): string | undefined {
  const match = /\b(?:at|from|to)\s+([a-z0-9][\w&'.-]*(?:\s+[a-z0-9][\w&'.-]*){0,2})/i.exec(text);
  if (!match) return undefined;
  const words: string[] = [];
  for (const word of match[1].split(/\s+/)) {
    if (STOP_WORDS.has(word.toLowerCase())) break;
    words.push(word);
  }
  const name = words.join(" ").replace(/[.,]+$/, "");
  return name && !/^\d+$/.test(name) ? name : undefined;
}

const EXPENSE_KEYWORDS: Array<[RegExp, string]> = [
  [/\b(emi|loans?|instal?lments?|mortgage|bajaj\s?fin(serv|ance)|kredit\s?bee|smfg|payu\s?finance|money\s?view|fibe|early\s?salary|lazypay|mpokket|stashfin|kissht|muthoot|manappuram|nbfc)\b/i, "EMI & Loans"],
  // Names that are also ordinary words ("a slice of pizza") only count next to a loan word.
  [/(?=.*\b(emi|loans?|instal?lments?|repay\w*)\b).*\b(slice|navi)\b/i, "EMI & Loans"],
  [/\b(food|dinner|lunch|breakfast|coffee|tea|swiggy|zomato|restaurant|cafe|groceries|grocery|snack)/i, "Food & Dining"],
  [/\b(uber|ola|cab|taxi|fuel|petrol|diesel|metro|bus|auto|parking|toll)\b/i, "Transportation"],
  [/\b(amazon|flipkart|shopping|clothes|shoes|shirt|gadget)/i, "Shopping"],
  [/\b(netflix|movie|cinema|spotify|game|concert|prime video)/i, "Entertainment"],
  [/\b(rent|electricity|water bill|bill|recharge|wifi|internet|gas|broadband)/i, "Bills & Utilities"],
  [/\b(doctor|medicine|pharmacy|hospital|clinic|dentist)/i, "Healthcare"],
  [/\b(course|book|books|tuition|school|college|class)/i, "Education"],
  [/\b(flight|hotel|trip|train ticket|airbnb|holiday)/i, "Travel"],
  [/\b(salon|haircut|spa|grooming)/i, "Personal Care"],
];

const INCOME_KEYWORDS: Array<[RegExp, string]> = [
  [/\bsalary\b/i, "Salary"],
  [/\bfreelance\b/i, "Freelance"],
  [/\bbonus\b/i, "Bonus"],
  [/\b(refund|reimburse)/i, "Reimbursement"],
  [/\b(dividend|interest|investment)/i, "Investments"],
  [/\bgift\b/i, "Gifts"],
];

function guessCategory(
  text: string,
  type: DraftType,
  counterParty: string | undefined,
  rules: Record<string, string>,
  allowed: string[],
  aliases: Record<string, string> = {},
): Pick<TransactionDraft, "category" | "categorySource"> {
  if (counterParty) {
    const remembered = rules[normalise(counterParty)];
    if (remembered && allowed.includes(remembered)) return { category: remembered, categorySource: "memory" };
  }
  // A name the user taught ("groceries" means Food & Dining) comes before the built-in keywords.
  const taught = aliasCategory(`${text} ${counterParty ?? ""}`, aliases, allowed);
  if (taught) return { category: taught, categorySource: "memory" };
  const table = type === "income" ? INCOME_KEYWORDS : EXPENSE_KEYWORDS;
  for (const [pattern, category] of table) {
    if (pattern.test(text) && allowed.includes(category)) return { category, categorySource: "keywords" };
  }
  return { category: "", categorySource: "none" };
}

/** "for work", "work expense" or "personal" written in the sentence itself. */
function sentenceContext(text: string): DraftContext | null {
  if (/\bpersonal\b/i.test(text)) return "personal";
  if (/\b(for|my)\s+work\b|\bwork\s+(expense|expenses|transaction|income|payment)\b/i.test(text)) return "work";
  return null;
}

/**
 * Reads a transaction out of a sentence with plain code: the amount, date and type are never
 * left to the model, so a number the user did not write can never reach the database.
 */
export function parseTransactionDraft(question: string, options: DraftOptions = {}): DraftResult {
  const { now = new Date(), rules = {}, aliases = {} } = options;
  // Saying "personal" or "for work" in the sentence beats the default and the active context.
  const context = sentenceContext(question) ?? options.context ?? "personal";
  const amount = extractAmount(question);
  if (amount === null || amount <= 0) {
    return { ok: false, reason: "no_amount", reply: "How much was it? Tell me the amount, for example \"add expense 450 for lunch\"." };
  }
  const type = extractType(question);
  const counterParty = extractCounterParty(question);
  const allowed = categoryOptions(type, context);
  return {
    ok: true,
    draft: {
      type,
      amount,
      counterParty,
      date: extractDate(question, now),
      context,
      ...guessCategory(question, type, counterParty, rules, allowed, aliases),
    },
  };
}

/** Values read from somewhere other than a sentence (for example a scanned bill). */
export interface DraftFields {
  type?: DraftType;
  amount: number;
  /** YYYY-MM-DD; today when missing. */
  date?: string;
  counterParty?: string;
  note?: string;
  /** Text the category keywords are matched against (defaults to the counterparty). */
  hint?: string;
}

/**
 * Builds a draft from values that are already extracted. The category comes from the same sources
 * as a typed draft: a remembered merchant first, then keywords, otherwise the user picks.
 */
export function draftFromFields(fields: DraftFields, options: DraftOptions = {}): TransactionDraft {
  const { now = new Date(), rules = {}, context = "personal", aliases = {} } = options;
  const type = fields.type ?? "expense";
  const allowed = categoryOptions(type, context);
  return {
    type,
    amount: fields.amount,
    counterParty: fields.counterParty,
    note: fields.note,
    date: fields.date ?? toLocalDate(now),
    context,
    ...guessCategory(fields.hint ?? fields.counterParty ?? "", type, fields.counterParty, rules, allowed, aliases),
  };
}

/* ------------------------------ model ------------------------------- */

/** Messages that ask the model to pick one category from the list and nothing else. */
export function buildCategoryMessages(question: string, type: DraftType, options: string[]): LLMMessage[] {
  return [
    {
      role: "system",
      content: `You label a ${type} transaction. Reply with exactly one category from this list and nothing else:\n${options.join("\n")}`,
    },
    { role: "user", content: question },
  ];
}

/** Accepts the model's reply only if it is one of the allowed categories (ignoring case and punctuation). */
export function parseCategoryReply(reply: string, options: string[]): string | null {
  const cleaned = normalise(reply.replace(/["'`.*]/g, ""));
  return options.find((o) => normalise(o) === cleaned) ?? null;
}

/* ----------------------------- validation --------------------------- */

const confirmSchema = transactionSchema.pick({ amount: true, date: true, category: true, type: true, counterParty: true, note: true });

export type DraftValidation = { ok: true } | { ok: false; error: string };

/** Final check before saving: the same rules as the add form, plus "category is one of the user's categories". */
export function validateDraft(draft: TransactionDraft): DraftValidation {
  const parsed = confirmSchema.safeParse(draft);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the details." };
  if (!categoryOptions(draft.type, draft.context).includes(draft.category)) {
    return { ok: false, error: "Pick a category from the list." };
  }
  if (Number.isNaN(new Date(draft.date).getTime())) return { ok: false, error: "Date is not valid." };
  return { ok: true };
}

/** Shown in the thread when a draft is waiting, saved or cancelled. */
export function describeDraft(draft: TransactionDraft, currency?: string): string {
  const amount = currency
    ? new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(draft.amount)
    : String(draft.amount);
  const who = draft.counterParty ? ` ${draft.type === "income" ? "from" : "at"} ${draft.counterParty}` : "";
  return `${draft.type === "income" ? "Income" : "Expense"} of ${amount}${who} on ${draft.date}`;
}
