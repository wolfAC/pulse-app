import { checkpoints, formatShort, isIsoDate, parseDate } from "../dates";
import { type ActionSpec, type Args, type FieldSpec, type ParseContext } from "../types";

const PRIORITIES = ["low", "medium", "high"] as const;
const CONTEXTS = ["work", "personal"] as const;
export const GOAL_TITLE_MAX = 100;
export const GOAL_ITEM_MAX = 80;
export const GOAL_ITEMS_MAX = 8;

const FIELDS: readonly FieldSpec[] = [
  { key: "title", label: "Goal", kind: "text", required: true, question: "What is the goal? Tell me in a few words.", hint: "short name of what the user wants to achieve, in their words" },
  {
    key: "dueDate",
    label: "Deadline",
    kind: "date",
    required: false,
    hint: "YYYY-MM-DD, only if the message gives a date or a time span",
    question: "When do you want to be done by, and how important is it (high, medium or low)? You can say \"skip\".",
  },
  { key: "priority", label: "Priority", kind: { enum: PRIORITIES }, required: false, question: "", askedWith: "dueDate", hint: "only if the message says low, medium, high or urgent" },
  { key: "context", label: "Context", kind: { enum: CONTEXTS }, required: false, question: "", hint: "only if the message says work or personal" },
];

/** "create a goal", "add a work goal to ...", "my goal is to ...". Savings goals are a different tracker. */
const REQUEST = /\b(?:create|add|make|set\s?up|start|begin|set|new)\b[^.?!\n]{0,30}?(?<!sav(?:ing|ings) )(?<!saving )\bgoals?\b|\bmy goal is\b/i;
const LEAD =
  /^\W*(?:(?:hey|hi|please|can you|could you|would you|i (?:want|need|would like|'d like) (?:you )?to|let'?s|help me)\s+)*(?:create|add|make|set\s?up|start|begin|set)\s+(?:me\s+)?(?:(?:a|an|my|the|new|another)\s+)*(?:(?:work|personal)\s+)?goals?\b|^\W*my goal is\b/i;

const priorityOf = (t: string): "low" | "medium" | "high" | undefined => {
  const explicit = t.match(/\b(high|medium|low)\s+priority\b|\bpriority\s*(?:is|of|:|=)?\s*(high|medium|low)\b/i);
  if (explicit) return (explicit[1] ?? explicit[2]).toLowerCase() as "low" | "medium" | "high";
  if (/\b(?:urgent|very important|top priority|critical)\b/i.test(t)) return "high";
  return undefined;
};

const contextOf = (t: string): "work" | "personal" | undefined => {
  const m = t.match(/\b(work|personal)\s+(?:goal|context)\b|\b(?:for|in|under)\s+(?:my\s+)?(work|personal)\b(?=\s*(?:[,;.!]|$))/i);
  return m ? ((m[1] ?? m[2]).toLowerCase() as "work" | "personal") : undefined;
};

/** Takes the date, priority and context phrases out of a sentence, leaving the goal itself. */
function stripClauses(text: string, today: Date): string {
  let out = text;
  out = out.replace(/[,;]?\s*\b(?:by|before|until|due(?: on| by)?|on or before|in)\s+[^,;.!?]+/gi, (m) => (parseDate(m, today) ? "" : m));
  out = out.replace(/[,;]?\s*\b(?:next (?:week|month|year)|tomorrow|today|(?:at )?the end of (?:the |this )?(?:year|month|week)|by (?:the )?year[- ]?end)\b/gi, (m) => (parseDate(m, today) ? "" : m));
  out = out.replace(/[,;]?\s*\b(?:with\s+|as\s+)?(?:(?:high|medium|low)\s+priority|priority\s*(?:is|of|:|=)?\s*(?:high|medium|low)|urgent|very important|top priority|critical)\b/gi, "");
  out = out.replace(/[,;]?\s*\b(?:(?:as|for|in|under)\s+)?(?:a\s+|my\s+)?(?:work|personal)\s+(?:goal|context)\b/gi, "");
  out = out.replace(/[,;]?\s*\b(?:for|in|under)\s+(?:my\s+)?(?:work|personal)\s*(?=[,;.!?]|$)/gi, "");
  return out;
}

function cleanTitle(raw: string): string | undefined {
  const t = raw
    .replace(/^[\s:,;.\-–—]+/, "")
    .replace(/^(?:to|of|for|called|named|titled|about|is|that)\b[\s:,-]*/i, "")
    .replace(/^(?:it'?s|it is|the goal is|name it|call it|title is|title:)\b[\s:,-]*/i, "")
    .replace(/^["'“‘]+|["'”’]+$/g, "")
    .replace(/[\s,;:.!?\-–—]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (t.length < 3) return undefined;
  const sentence = t.charAt(0).toUpperCase() + t.slice(1);
  return sentence.length > GOAL_TITLE_MAX ? `${sentence.slice(0, GOAL_TITLE_MAX - 1).trimEnd()}…` : sentence;
}

const compact = (args: Args): Args => Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined && v !== ""));

function fromText(text: string, ctx: ParseContext): Args {
  const lead = text.match(LEAD);
  const rest = lead ? text.slice(lead[0].length) : text;
  const dueDate = parseDate(rest, ctx.today) ?? undefined;
  return compact({
    title: lead ? cleanTitle(stripClauses(rest, ctx.today)) : undefined,
    dueDate,
    priority: priorityOf(text),
    context: contextOf(text) ?? (lead?.[0].match(/\b(work|personal)\s+goals?\b/i)?.[1]?.toLowerCase() as "work" | "personal" | undefined),
  });
}

function fromAnswer(field: string, text: string, ctx: ParseContext): Args {
  const loose = text.trim();
  if (field === "title") {
    return compact({
      title: cleanTitle(stripClauses(loose, ctx.today)),
      dueDate: parseDate(loose, ctx.today) ?? undefined,
      priority: priorityOf(loose),
      context: contextOf(loose),
    });
  }
  // The deadline question also takes the priority; a bare "high" or "next month" is enough here.
  const word = loose.match(/\b(high|medium|low)\b/i)?.[1].toLowerCase() as "low" | "medium" | "high" | undefined;
  return compact({
    dueDate: parseDate(loose, ctx.today) ?? undefined,
    priority: priorityOf(loose) ?? word ?? (/\b(?:urgent|important|asap)\b/i.test(loose) ? "high" : undefined),
    context: contextOf(loose),
  });
}

function fromCorrection(text: string, ctx: ParseContext): Args {
  const args: Args = {};
  const priority = priorityOf(text) ?? (/\b(?:priority|importance)\b/i.test(text) ? text.match(/\b(high|medium|low)\b/i)?.[1].toLowerCase() : undefined);
  if (priority) args.priority = priority;
  if (/\b(?:deadline|due|finish|done|complete|date)\b/i.test(text) || /\b(?:by|before|until)\b/i.test(text)) {
    const d = parseDate(text, ctx.today);
    if (d) args.dueDate = d;
  }
  if (/\b(?:no|remove|clear|without)\s+(?:the\s+)?(?:deadline|due date)\b/i.test(text)) args.dueDate = "";
  const context = contextOf(text) ?? (/\b(?:make|move|switch|change)\b.*\b(work|personal)\b/i.exec(text)?.[1]?.toLowerCase() as "work" | "personal" | undefined);
  if (context) args.context = context;
  const rename = text.match(/\b(?:rename|call|name|retitle)\b(?:\s+(?:it|the goal|this))?(?:\s+to|\s+as)?\s*[:-]?\s*["“']?([^"”'\n]{3,})/i) ?? text.match(/\btitle\s+(?:to|is|:)\s*["“']?([^"”'\n]{3,})/i);
  if (rename) {
    const title = cleanTitle(rename[1]);
    if (title) args.title = title;
  }
  return args;
}

function buildItems(args: Args, ctx: ParseContext): string[] {
  const short = (args.title ?? "your goal").slice(0, 40);
  if (args.dueDate && isIsoDate(args.dueDate)) {
    const [a, b, c] = checkpoints(ctx.today, args.dueDate, 3);
    if (a && b && c) {
      return [
        `Plan the first steps (by ${formatShort(a)})`,
        `Halfway: review progress (by ${formatShort(b)})`,
        `Finish: ${short} (by ${formatShort(c)})`,
      ];
    }
  }
  return ["Plan the first steps", "Make steady progress", `Review and finish: ${short}`];
}

export const goalAction: ActionSpec = {
  name: "create_goal",
  noun: "goal",
  description: "Create a personal or work goal the user wants to achieve, with an optional deadline and priority.",
  fields: FIELDS,
  planned: true,
  defaults: (ctx) => ({ priority: "medium", context: ctx.defaultContext }),
  // A how-to question ("how do I create a goal?") is for the help answers, not a request.
  matches: (text) => REQUEST.test(text) && !/^\W*(?:how|what|why|where|when|which)\b/i.test(text),
  fromText,
  fromAnswer,
  fromCorrection,
  buildItems,
  validate(args, items) {
    if (!args.title?.trim()) return { ok: false, error: "Give the goal a name." };
    if (args.title.length > GOAL_TITLE_MAX) return { ok: false, error: `Keep the name under ${GOAL_TITLE_MAX} characters.` };
    if (args.priority && !PRIORITIES.includes(args.priority as (typeof PRIORITIES)[number])) return { ok: false, error: "Pick a priority." };
    if (args.dueDate && !isIsoDate(args.dueDate)) return { ok: false, error: "That deadline isn't a valid date." };
    if (items.length > GOAL_ITEMS_MAX) return { ok: false, error: `Keep the plan to ${GOAL_ITEMS_MAX} steps or fewer.` };
    if (items.some((i) => !i.trim() || i.length > GOAL_ITEM_MAX)) return { ok: false, error: `Each step needs 1 to ${GOAL_ITEM_MAX} characters.` };
    return { ok: true };
  },
  describe(args) {
    const parts = [args.title ?? "Goal"];
    if (args.dueDate) parts.push(`due ${formatShort(args.dueDate)}`);
    parts.push(`${args.priority ?? "medium"} priority`);
    return parts.join(", ");
  },
};
