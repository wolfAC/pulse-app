import { formatShort, isIsoDate, parseDate } from "../dates";
import type { ActionSpec, Args, FieldSpec } from "../types";
import { answerWith, cleanName, compact, correctWith, parseAmount, requireFields, stripDates, type FieldReader } from "./shared";

const FIELDS: readonly FieldSpec[] = [
  { key: "title", label: "Saving for", kind: "text", required: true, question: "What are you saving for?", hint: "what the money is for, in the user's words" },
  { key: "targetAmount", label: "Target amount", kind: "number", required: true, question: "How much do you want to save?", hint: "the amount to reach, as a number", mention: /\b(?:target|goal|amount|total)\b/i },
  { key: "deadline", label: "Deadline", kind: "date", required: false, question: "By when? Say a date, or \"skip\".", hint: "YYYY-MM-DD, only if the message gives a date", mention: /\b(?:deadline|by|due|date)\b/i },
  { key: "currentAmount", label: "Already saved", kind: "number", required: false, question: "", askedWith: "deadline", hint: "only if the message says how much is already saved", mention: /\b(?:already|saved so far|current)\b/i },
];

const REQUEST =
  /\bsav(?:ings?|ing)\s+goal\b|\bsave(?:\s+up)?\s+(?:₹|rs\.?|inr|\$|€|£)?\s*\d|\b(?:want|need|plan|trying|going) to save\b[^.?!]*\d|\bsave up for\b/i;
const ALREADY = /\balready\s+(?:saved|have|got|put(?:\s+away)?)\b\s*/i;

const readers: FieldReader = (key, text, ctx) => {
  const [core, saved] = text.split(ALREADY);
  if (key === "targetAmount") return stringOf(parseAmount(core));
  if (key === "currentAmount") return stringOf(parseAmount(saved ?? (/^\s*[\d₹$,.\s]+(?:k|lakh)?\s*$/i.test(text) ? text : "")));
  if (key === "deadline") return parseDate(core, ctx.today) ?? undefined;
  if (key === "title") {
    const t = titleOf(core, ctx);
    return t;
  }
  return undefined;
};

const stringOf = (n: number | undefined) => (n === undefined ? undefined : String(n));

/** What the money is for: the words after "for", or after "goal called/named". */
function titleOf(text: string, ctx: Parameters<FieldReader>[2]): string | undefined {
  const bare = stripDates(text, ctx);
  const m = bare.match(/\b(?:goal\s+)?(?:called|named|titled)\s+(.+)$/i) ?? bare.match(/\bfor\s+(?:a|an|the|my)?\s*(.+)$/i);
  const candidate = m ? m[1] : /^[^\d₹$]*$/.test(bare) && !/\bsav/i.test(bare) ? bare : "";
  if (!candidate || /^\W*(?:₹|rs\.?|inr|\$)?\s*\d/i.test(candidate)) return undefined;
  const what = candidate.split(/\s+(?:of|worth|target(?:ing)?|with)\s+(?:₹|rs\.?|inr|\$)?\s*\d/i)[0];
  return cleanName(what.replace(/\b(?:goal|savings?)\b.*$/i, ""), 100, 2);
}

export const savingsAction: ActionSpec = {
  name: "create_savings_goal",
  noun: "savings goal",
  description: "Create a savings goal: save a target amount of money for something, optionally by a date.",
  fields: FIELDS,
  planned: false,
  matches: (text) => REQUEST.test(text) && !/^\W*(?:how|what|why|where|when|which)\b/i.test(text),
  fromText(text, ctx) {
    return compact({
      title: readers("title", text, ctx),
      targetAmount: readers("targetAmount", text, ctx),
      deadline: readers("deadline", text, ctx),
      currentAmount: ALREADY.test(text) ? readers("currentAmount", text, ctx) : undefined,
    });
  },
  fromAnswer: answerWith(FIELDS, readers),
  fromCorrection: correctWith(FIELDS, readers),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(FIELDS, args);
    if (missing) return { ok: false, error: missing };
    if (!(Number(args.targetAmount) > 0)) return { ok: false, error: "The target must be more than zero." };
    if (args.currentAmount && !(Number(args.currentAmount) >= 0)) return { ok: false, error: "Already saved can't be negative." };
    if (args.deadline && !isIsoDate(args.deadline)) return { ok: false, error: "That deadline isn't a valid date." };
    if (args.title && args.title.length > 100) return { ok: false, error: "Keep the name under 100 characters." };
    return { ok: true };
  },
  describe: (args) => `${args.title ?? "Savings goal"}, ${args.targetAmount ?? "?"}${args.deadline ? `, by ${formatShort(args.deadline)}` : ""}`,
};
