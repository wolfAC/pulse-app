import { cap, answerWith, cleanName, compact, correctWith, parseTime, pickEnum, requireFields, type FieldReader } from "./shared";
import type { ActionSpec, Args, FieldSpec } from "../types";

const FREQUENCIES = ["daily", "weekly"] as const;

const FIELDS: readonly FieldSpec[] = [
  { key: "name", label: "Habit", kind: "text", required: true, question: "What habit do you want to build?", hint: "the habit, without the schedule words" },
  {
    key: "frequency",
    label: "How often",
    kind: { enum: FREQUENCIES },
    required: false,
    question: "How often: daily or weekly? And what time should I remind you, if at all? Say \"skip\" for daily with no reminder.",
    hint: "only if the message says daily or weekly",
  },
  { key: "reminderTime", label: "Reminder", kind: "time", required: false, question: "", askedWith: "frequency", hint: "HH:mm, only if the message gives a time of day", mention: /\b(?:remind|reminder|time|at)\b/i },
  { key: "targetPerWeek", label: "Times per week", kind: "number", required: false, question: "", hint: "only if the message says N times a week", mention: /\btimes?\b|\bper week\b|\ba week\b/i },
  { key: "context", label: "Where it belongs", kind: { enum: ["work", "personal"] as const }, required: false, question: "", hint: "only if the message says work or personal" },
];

const REQUEST = /\b(?:create|add|start|build|track|set\s?up|new|begin)\b[^.?!\n]{0,25}?\bhabit\b|\bnew habit\b/i;
const LEAD =
  /^\W*(?:(?:hey|hi|please|can you|could you|would you|i (?:want|need|would like|'d like) (?:you )?to|let'?s|help me)\s+)*(?:create|add|start|build|track|set\s?up|begin)\s+(?:me\s+)?(?:(?:a|an|my|the|new)\s+)*(?:(?:work|personal)\s+)?habit\b(?:\s+of)?/i;
const SCHEDULE =
  /[,;]?\s*\b(?:every\s+(?:day|morning|evening|night|week|weekday)|daily|weekly|each\s+(?:day|week)|\d\s*(?:x|times?)\s*(?:a|per)\s*week|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?|(?:in the )?(?:morning|evening))\b/gi;

const read: FieldReader = (key, text) => {
  if (key === "frequency") return pickEnum(text, { weekly: /\b(?:weekly|every week|each week|\d\s*(?:x|times?)\s*(?:a|per)\s*week|once a week)\b/i, daily: /\b(?:daily|every (?:day|morning|evening|night)|each day|once a day|everyday)\b/i });
  if (key === "reminderTime") return parseTime(text);
  if (key === "targetPerWeek") {
    const n = text.match(/\b([1-7])\s*(?:x|times?)\s*(?:a|per)\s*week\b/i)?.[1] ?? (/^\s*([1-7])\s*$/.exec(text)?.[1]);
    return n;
  }
  if (key === "context") return text.match(/\b(work|personal)\b(?:\s+habit)?/i)?.[1]?.toLowerCase();
  if (key === "name") return cleanName(text.replace(SCHEDULE, ""), 80);
  return undefined;
};

export const habitAction: ActionSpec = {
  name: "create_habit",
  noun: "habit",
  description: "Create a habit to repeat daily or weekly, with an optional reminder time.",
  fields: FIELDS,
  planned: false,
  defaults: (_ctx, args) => ({ frequency: "daily", ...(args.frequency === "weekly" && !args.targetPerWeek ? { targetPerWeek: "3" } : {}) }),
  matches: (text) => REQUEST.test(text) && !/^\W*(?:how|what|why|where|when|which)\b/i.test(text),
  fromText(text) {
    const lead = text.match(LEAD);
    const rest = lead ? text.slice(lead[0].length) : text;
    return compact({
      name: lead ? read("name", rest, undefined as never) : undefined,
      frequency: read("frequency", text, undefined as never),
      reminderTime: read("reminderTime", text, undefined as never),
      targetPerWeek: read("targetPerWeek", text, undefined as never),
      context: /\b(?:work|personal)\s+habit\b|\bfor\s+(?:my\s+)?(?:work|personal)\b/i.test(text) ? read("context", text, undefined as never) : undefined,
    });
  },
  fromAnswer: answerWith(FIELDS, (key, text, ctx) => (key === "frequency" ? (read(key, text, ctx) ?? pickEnum(text, { weekly: /\bweek/i, daily: /\bday|daily|everyday/i })) : read(key, text, ctx))),
  fromCorrection: correctWith(FIELDS, read, "name"),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(FIELDS, args);
    if (missing) return { ok: false, error: missing };
    if ((args.name ?? "").length < 2 || (args.name ?? "").length > 80) return { ok: false, error: "The habit name needs 2 to 80 characters." };
    if (args.reminderTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.reminderTime)) return { ok: false, error: "The reminder time should look like 07:30." };
    if (args.targetPerWeek && !(Number(args.targetPerWeek) >= 1 && Number(args.targetPerWeek) <= 7)) return { ok: false, error: "Times per week must be 1 to 7." };
    return { ok: true };
  },
  describe: (args) => `${args.name ?? "Habit"}, ${args.frequency ?? "daily"}${args.reminderTime ? ` at ${args.reminderTime}` : ""}${args.frequency === "weekly" && args.targetPerWeek ? `, ${cap(args.targetPerWeek)}x a week` : ""}`,
};
