import { isoOf, parseDate } from "../dates";
import type { ActionSpec, Args, FieldSpec, ParseContext } from "../types";

/** Small readers shared by the tracker specs. All pure. */

const MONTH_WORDS = /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;
const MULTIPLIER: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, crore: 1e7, crores: 1e7, cr: 1e7, m: 1e6, million: 1e6 };

export const compact = (args: Args): Args => Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined && v !== ""));
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const today = (ctx: ParseContext) => isoOf(ctx.today);

/**
 * The money amount in a sentence: "50000", "₹50,000", "50k", "1.5 lakh". A number with a currency sign or
 * a size word wins; otherwise the first plain number that is not part of a date ("30 June", "5th").
 */
export function parseAmount(text: string, options: { units?: boolean } = {}): number | undefined {
  const t = text.replace(/(\d),(?=\d)/g, "$1");
  const re = /(₹|rs\.?|inr|\$|usd|eur|€|£)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|crores?|cr|million|m)?\b/gi;
  let plain: number | undefined;
  for (const m of t.matchAll(re)) {
    const idx = m.index ?? 0;
    const before = t.slice(0, idx).trimEnd();
    const after = t.slice(idx + m[0].length);
    const mult = m[3] ? MULTIPLIER[m[3].toLowerCase()] : 1;
    const value = Number(m[2]) * mult;
    if (!Number.isFinite(value) || value <= 0) continue;
    if (m[1] || m[3]) return value;
    const isDate =
      /^(?:st|nd|rd|th)\b/i.test(after) ||
      MONTH_WORDS.test(after.trimStart()) ||
      /(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?$/i.test(before) ||
      /\d{4}-\d{2}$/.test(before) ||
      /^-\d/.test(after) ||
      (!options.units && /^(?:am|pm|%|min|mins|minutes?|hours?|hrs?|km|kms|mi|miles?|kg|kgs|mg|ml|times?|days?|weeks?|months?|years?|steps|bpm|cal|kcal)\b/i.test(after.trimStart()));
    if (!isDate && plain === undefined) plain = value;
  }
  return plain;
}

/** A number written next to one of the units ("30 minutes", "5 km"), in the first unit group's terms via `scale`. */
export function parseWithUnit(text: string, unit: RegExp, scale = 1): number | undefined {
  const m = text.replace(/(\d),(?=\d)/g, "$1").match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:${unit.source})`, "i"));
  return m ? Number(m[1]) * scale : undefined;
}

/** Duration in minutes: "30 minutes", "45 min", "1.5 hours", "1 hour 20 min". */
export function parseMinutes(text: string): number | undefined {
  const h = parseWithUnit(text, /h(?:ours?|rs?)?\b/, 60);
  const m = parseWithUnit(text, /m(?:in(?:ute)?s?)\b/);
  if (h === undefined && m === undefined) return undefined;
  return Math.round((h ?? 0) + (m ?? 0));
}

/** "7am", "at 7:30 pm", "18:00" as HH:mm. */
export function parseTime(text: string): string | undefined {
  const m = text.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ?? text.match(/\bat\s+(\d{1,2}):(\d{2})\b/i) ?? text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (!m) return undefined;
  let hour = Number(m[1]);
  const minute = m[2] ? Number(m[2]) : 0;
  const meridiem = m[3]?.toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return undefined;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Which of `choices` the text names, by synonym patterns. */
export function pickEnum(text: string, choices: Record<string, RegExp>): string | undefined {
  return Object.entries(choices).find(([, re]) => re.test(text))?.[0];
}

/** Cleans a name read from a sentence: lead-in words, quotes and trailing punctuation removed. */
export function cleanName(raw: string, max: number, min = 2): string | undefined {
  const t = raw
    .replace(/^[\s:,;.\-–—]+/, "")
    .replace(/^(?:to|of|for|called|named|titled|about|is|that|my|the|a|an)\b[\s:,-]*/i, "")
    .replace(/^(?:to|of|for|called|named|titled|about|is|that|my|the|a|an)\b[\s:,-]*/i, "")
    .replace(/^["'“‘]+|["'”’]+$/g, "")
    .replace(/[\s,;:.!?\-–—]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length < min) return undefined;
  const sentence = cap(t);
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
}

/** Removes the "create a …" lead from a request, returning what follows (or null if there is none). */
export function afterLead(text: string, lead: RegExp): string | null {
  const m = text.match(lead);
  return m ? text.slice(m[0].length) : null;
}

/** Removes every phrase `parseDate` can read (with its "by"/"on" word), leaving the rest. */
export function stripDates(text: string, ctx: ParseContext): string {
  return text
    .replace(/[,;]?\s*\b(?:by|before|until|due(?: on| by)?|on|in)\s+[^,;.!?]+/gi, (m) => (parseDate(m, ctx.today) ? "" : m))
    .replace(/[,;]?\s*\b(?:next (?:week|month|year)|tomorrow|today|yesterday)\b/gi, "");
}

export type FieldReader = (key: string, text: string, ctx: ParseContext) => string | undefined;

/** `fromAnswer` for specs that have one reader per field: reads the asked field and the ones asked with it. */
export function answerWith(fields: readonly FieldSpec[], read: FieldReader): ActionSpec["fromAnswer"] {
  return (field, text, ctx) => {
    const out: Args = {};
    for (const f of fields) {
      if (f.key !== field && f.askedWith !== field) continue;
      const v = read(f.key, text, ctx);
      if (v !== undefined) out[f.key] = v;
    }
    return compact(out);
  };
}

/** `fromCorrection`: a typed fix reads only the fields it mentions (or enum fields whose value it names). */
export function correctWith(fields: readonly FieldSpec[], read: FieldReader, rename?: string): ActionSpec["fromCorrection"] {
  return (text, ctx) => {
    const out: Args = {};
    for (const f of fields) {
      if (f.kind === "text") continue;
      const named = typeof f.kind === "object" || (f.mention?.test(text) ?? false);
      if (!named) continue;
      const v = read(f.key, text, ctx);
      if (v !== undefined) out[f.key] = v;
    }
    const key = rename ?? fields.find((f) => f.kind === "text" && f.required)?.key;
    if (key) {
      const m =
        text.match(/\b(?:rename|call|name|retitle)\b(?:\s+(?:it|this|that))?(?:\s+to|\s+as)?\s*[:-]?\s*["“']?([^"”'\n]{2,})/i) ??
        text.match(/\b(?:title|name)\s+(?:to|is|:)\s*["“']?([^"”'\n]{2,})/i);
      const name = m ? cleanName(m[1], 100) : undefined;
      if (name) out[key] = name;
    }
    return compact(out);
  };
}

/** Standard validation for a list of required fields plus a few ranges. */
export function requireFields(fields: readonly FieldSpec[], args: Args): string | null {
  for (const f of fields) {
    if (f.required && !(args[f.key] ?? "").trim()) return `${f.label} is needed.`;
  }
  return null;
}
