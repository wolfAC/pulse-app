import { formatShort, isIsoDate, parseDate } from "../dates";
import type { ActionSpec, Args, FieldSpec } from "../types";
import { answerWith, cleanName, compact, correctWith, pickEnum, requireFields, stripDates, today, type FieldReader } from "./shared";

const CATEGORIES = ["personal", "career", "finance", "health", "productivity"] as const;

const FIELDS: readonly FieldSpec[] = [
  { key: "title", label: "Event", kind: "text", required: true, question: "What happened? Describe the event in a few words.", hint: "what happened, in the user's words" },
  { key: "startDate", label: "Date", kind: "date", required: false, question: "When was it? Say \"today\", a date, or \"skip\" for today.", hint: "YYYY-MM-DD, only if the message gives a date", mention: /\b(?:date|day|when|on)\b/i },
  { key: "category", label: "Category", kind: { enum: CATEGORIES }, required: false, question: "", hint: "only if the message says personal, career, finance, health or productivity" },
  { key: "impactLevel", label: "Impact (1-5)", kind: "number", required: false, question: "", hint: "1 to 5, only if the message says the impact", mention: /\b(?:impact|importance|big|major)\b/i },
];

const REQUEST = /\b(?:add|log|record|create|note(?:\s+down)?)\b[^.?!\n]{0,30}?\b(?:event|milestone|timeline entry)\b/i;
const LEAD =
  /^\W*(?:(?:hey|hi|please|can you|could you|would you|i (?:want|need|would like|'d like) (?:you )?to|let'?s|help me)\s+)*(?:add|log|record|create|note(?:\s+down)?)\s+(?:an?|the|my|new)?\s*(?:new\s+)?(?:(?:personal|career|finance|health|productivity)\s+)?(?:event|milestone|timeline entry)\b/i;

const read: FieldReader = (key, text, ctx) => {
  if (key === "startDate") return parseDate(text, ctx.today) ?? undefined;
  if (key === "category") return pickEnum(text, Object.fromEntries(CATEGORIES.map((c) => [c, new RegExp(`\\b${c}\\b`, "i")])));
  if (key === "impactLevel") {
    const n = text.match(/\bimpact(?:\s*(?:level|of|is|:))?\s*([1-5])\b/i)?.[1] ?? /^\s*([1-5])\s*$/.exec(text)?.[1];
    if (n) return n;
    if (/\b(?:high|big|major|huge)\s+impact\b/i.test(text)) return "4";
    if (/\b(?:low|small|minor)\s+impact\b/i.test(text)) return "2";
    return undefined;
  }
  if (key === "title") return cleanName(stripDates(text, ctx).replace(/[,;]?\s*\b(?:high|big|major|huge|low|small|minor)\s+impact\b/gi, "").replace(/[,;]?\s*\bimpact\s*(?:level|of|is|:)?\s*[1-5]\b/gi, "").replace(/[,;]\s*(?:personal|career|finance|health|productivity)\b/gi, ""), 100, 2);
  return undefined;
};

export const eventAction: ActionSpec = {
  name: "create_event",
  noun: "event",
  description: "Add an event or milestone to the life timeline, with a date, category and impact from 1 to 5.",
  fields: FIELDS,
  planned: false,
  defaults: (ctx) => ({ startDate: today(ctx), category: "personal", impactLevel: "3" }),
  matches: (text) => REQUEST.test(text) && !/^\W*(?:how|what|why|where|when|which)\b/i.test(text),
  fromText(text, ctx) {
    const lead = text.match(LEAD);
    return compact({
      title: lead ? read("title", text.slice(lead[0].length), ctx) : undefined,
      startDate: read("startDate", text, ctx),
      category: read("category", text, ctx),
      impactLevel: read("impactLevel", text, ctx),
    });
  },
  fromAnswer: answerWith(FIELDS, read),
  fromCorrection: correctWith(FIELDS, read),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(FIELDS, args);
    if (missing) return { ok: false, error: missing };
    if ((args.title ?? "").length > 100) return { ok: false, error: "Keep the title under 100 characters." };
    if (args.startDate && !isIsoDate(args.startDate)) return { ok: false, error: "That date isn't valid." };
    const impact = Number(args.impactLevel ?? 3);
    if (!Number.isInteger(impact) || impact < 1 || impact > 5) return { ok: false, error: "Impact is a whole number from 1 to 5." };
    return { ok: true };
  },
  describe: (args) => `${args.title ?? "Event"}${args.startDate ? `, ${formatShort(args.startDate)}` : ""}, ${args.category ?? "personal"}`,
};
