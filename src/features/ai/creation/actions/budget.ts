import type { ActionSpec, Args, FieldSpec, ParseContext } from "../types";
import { answerWith, compact, correctWith, parseAmount, requireFields, type FieldReader } from "./shared";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

const FIELDS: readonly FieldSpec[] = [
  {
    key: "category",
    label: "Category",
    kind: "text",
    required: true,
    question: "Which category is the budget for?",
    hint: "the spending category, from the user's list",
    choices: (ctx) => ctx.categories ?? [],
    mention: /\b(?:category|for)\b/i,
  },
  { key: "limit", label: "Monthly limit", kind: "number", required: true, question: "What is the limit for the month?", hint: "the amount, as a number", mention: /\b(?:limit|amount|budget)\b/i },
  { key: "month", label: "Month", kind: "month", required: false, question: "", hint: "YYYY-MM, only if the message names a month", mention: /\bmonth\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i },
];

const REQUEST = /\b(?:set|create|add|make|start)\b[^.?!\n]{0,25}?\bbudget\b/i;

/** The user's category the text names: the whole name, or its first word ("food" for "Food & Dining"). */
export function matchCategory(text: string, categories: readonly string[] | undefined): string | undefined {
  if (!categories?.length) return undefined;
  const t = text.toLowerCase();
  const exact = categories.find((c) => t.includes(c.toLowerCase()));
  if (exact) return exact;
  const said = t.match(/[a-z0-9]{4,}/g) ?? [];
  return categories.find((c) => {
    const first = c.toLowerCase().split(/[^a-z0-9]+/).find((w) => w.length >= 4);
    // "food" for "Food & Dining", and "transport" for "Transportation".
    return first ? said.some((w) => first.startsWith(w) || w.startsWith(first)) : false;
  });
}

function monthOf(text: string, ctx: ParseContext): string | undefined {
  if (/\bnext month\b/i.test(text)) return monthKey(new Date(ctx.today.getFullYear(), ctx.today.getMonth() + 1, 1));
  const iso = text.match(/\b(\d{4})-(0[1-9]|1[0-2])\b/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const named = text.match(new RegExp(`\\b(?:for|in|of)\\s+(${MONTHS.join("|")})[a-z]*(?:\\s+(\\d{4}))?\\b`, "i"));
  if (!named) return undefined;
  const index = MONTHS.indexOf(named[1].toLowerCase());
  const year = named[2] ? Number(named[2]) : ctx.today.getMonth() > index ? ctx.today.getFullYear() + 1 : ctx.today.getFullYear();
  return `${year}-${String(index + 1).padStart(2, "0")}`;
}

const read: FieldReader = (key, text, ctx) => {
  if (key === "category") return matchCategory(text, ctx.categories);
  if (key === "limit") {
    const v = parseAmount(text.replace(/\b(?:for|in|of)\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?/gi, ""));
    return v === undefined ? undefined : String(v);
  }
  if (key === "month") return monthOf(text, ctx);
  return undefined;
};

export const budgetAction: ActionSpec = {
  name: "create_budget",
  noun: "budget",
  description: "Set a monthly spending budget (a limit) for one expense category.",
  fields: FIELDS,
  planned: false,
  defaults: (ctx) => ({ month: monthKey(ctx.today) }),
  matches: (text) => REQUEST.test(text) && !/^\W*(?:how|what|why|where|when|which)\b/i.test(text),
  fromText: (text, ctx) => compact({ category: read("category", text, ctx), limit: read("limit", text, ctx), month: read("month", text, ctx) }),
  fromAnswer: answerWith(FIELDS, read),
  fromCorrection: correctWith(FIELDS, read),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(FIELDS, args);
    if (missing) return { ok: false, error: missing };
    if (!(Number(args.limit) > 0)) return { ok: false, error: "The limit must be more than zero." };
    if (args.month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) return { ok: false, error: "The month should look like 2027-03." };
    return { ok: true };
  },
  describe: (args) => `${args.category ?? "Budget"}, limit ${args.limit ?? "?"} for ${args.month ?? "this month"}`,
};
