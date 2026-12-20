import type { LLMChatOptions, LLMMessage } from "../types";
import { parseAmount, parseTime } from "./actions/shared";
import { isIsoDate, isoOf, mentionsDate } from "./dates";
import { creationGrammar, creationJsonSchema, STEPS_GRAMMAR, STEPS_JSON_SCHEMA } from "./grammar";
import { ACTIONS } from "./registry";
import type { ActionSpec, Args, FieldSpec, ParseContext } from "./types";

/**
 * The only job the model has here: read a message into data (`{action, args}`). It never decides
 * what is missing, never saves and never writes the plan; `groundArgs` throws away anything the
 * message does not support, and code fills the rest.
 */

export type ChatFn = (messages: LLMMessage[], options: LLMChatOptions) => Promise<string>;

const kindOf = (f: FieldSpec) =>
  typeof f.kind === "object" ? f.kind.enum.join("|") : f.kind === "date" ? "YYYY-MM-DD" : f.kind === "time" ? "HH:mm" : f.kind === "month" ? "YYYY-MM" : f.kind;

const EXAMPLES: [string, string][] = [
  [
    "create a goal to run a half marathon by 30 September, high priority",
    '{"action":"create_goal","args":{"title":"Run a half marathon","dueDate":"2026-09-30","priority":"high","context":null}}',
  ],
  ["add a goal", '{"action":"create_goal","args":{"title":null,"dueDate":null,"priority":null,"context":null}}'],
  [
    "set a work goal: ship the new onboarding next month",
    '{"action":"create_goal","args":{"title":"Ship the new onboarding","dueDate":"2026-11-30","priority":null,"context":"work"}}',
  ],
  [
    "save 50k for a bike by June",
    '{"action":"create_savings_goal","args":{"title":"Bike","targetAmount":50000,"deadline":"2027-06-30","currentAmount":null}}',
  ],
  [
    "start a habit to meditate every morning at 7am",
    '{"action":"create_habit","args":{"name":"Meditate","frequency":"daily","reminderTime":"07:00","targetPerWeek":null,"context":null}}',
  ],
  [
    "add medicine Metformin 500 mg twice a day",
    '{"action":"add_medicine","args":{"name":"Metformin","dose":500,"unit":"mg","frequency":"twice_daily"}}',
  ],
  ["what did I spend on food", '{"action":"none","args":{}}'],
];

export function buildCreationMessages(text: string, ctx: ParseContext, actions: readonly ActionSpec[] = ACTIONS): LLMMessage[] {
  const catalogue = actions
    .map((a) => `- ${a.name}: ${a.description}\n  args: ${a.fields.map((f) => `${f.key} (${kindOf(f)}${f.hint ? `; ${f.hint}` : ""})`).join(", ")}`)
    .join("\n");
  const system = [
    "You read one message from a person using a personal tracking app and answer with one line of JSON: {\"action\": ..., \"args\": {...}}.",
    `Today is ${isoOf(ctx.today)}.`,
    "Actions:",
    catalogue,
    'Use "none" when the message is not asking for one of these actions.',
    "Every arg is null unless the message says it. Never invent or guess a value.",
  ].join("\n");
  const shots = EXAMPLES.flatMap(([user, reply]): LLMMessage[] => [
    { role: "user", content: user },
    { role: "assistant", content: reply },
  ]);
  return [{ role: "system", content: system }, ...shots, { role: "user", content: text }];
}

export const creationOptions = (actions: readonly ActionSpec[] = ACTIONS): LLMChatOptions => ({
  temperature: 0,
  maxTokens: 140,
  grammar: creationGrammar(actions),
  jsonSchema: creationJsonSchema(actions),
});

const WORD = /[a-z0-9]{4,}/g;
const words = (s: string) => new Set(s.toLowerCase().match(WORD) ?? []);

const ENUM_SYNONYMS: Record<string, RegExp> = { high: /\b(?:high|urgent|asap|critical|very important)\b/i };

/**
 * Keeps only what the message supports: a title must share a word with it, a date needs words that
 * point at a date and must not be in the past, a choice must be said. Everything else is dropped.
 */
export function groundArgs(spec: ActionSpec, raw: Record<string, unknown>, text: string, ctx: ParseContext): Args {
  const out: Args = {};
  const said = words(text);
  for (const f of spec.fields) {
    const value = raw[f.key];
    if (typeof value === "number" && f.kind === "number") {
      // A number must be one the message says: 50000 for "50k", or the digits themselves.
      const digits = text.replace(/,/g, "");
      if (value > 0 && (parseAmount(text, { units: true }) === value || digits.includes(String(value)))) out[f.key] = String(value);
      continue;
    }
    if (typeof value !== "string" || !value.trim()) continue;
    const v = value.trim();
    if (typeof f.kind === "object") {
      const choice = v.toLowerCase();
      if (f.kind.enum.includes(choice) && (new RegExp(`\\b${choice.replace(/_/g, "[ _]?")}\\b`, "i").test(text) || ENUM_SYNONYMS[choice]?.test(text))) out[f.key] = choice;
    } else if (f.kind === "number") {
      continue;
    } else if (f.kind === "time") {
      if (parseTime(text) === v) out[f.key] = v;
    } else if (f.kind === "month") {
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(v) && mentionsDate(text)) out[f.key] = v;
    } else if (f.kind === "date") {
      if (isIsoDate(v) && mentionsDate(text) && v >= isoOf(ctx.today)) out[f.key] = v;
    } else if ([...words(v)].some((w) => said.has(w))) {
      out[f.key] = v.slice(0, 100);
    }
  }
  return out;
}

export type Reading = { action: string; args: Record<string, unknown> };

/** Strict read of the model's reply; anything else is "no reading". */
export function parseCreationReply(reply: string): Reading | null {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(reply.slice(start, end + 1));
    if (!parsed || typeof parsed !== "object") return null;
    const { action, args } = parsed as { action?: unknown; args?: unknown };
    if (typeof action !== "string") return null;
    return { action, args: args && typeof args === "object" ? (args as Record<string, unknown>) : {} };
  } catch {
    return null;
  }
}

/**
 * Asks the model to read `text` for `spec`. Returns the grounded values, or `{}` when the model is
 * unavailable, says it is not this action, or answers badly: code then does it all by itself.
 */
export async function readWithModel(chat: ChatFn, spec: ActionSpec, text: string, ctx: ParseContext): Promise<Args> {
  try {
    const reading = parseCreationReply(await chat(buildCreationMessages(text, ctx), creationOptions()));
    if (!reading || reading.action !== spec.name) return {};
    return groundArgs(spec, reading.args, text, ctx);
  } catch {
    return {};
  }
}

/** Optional smart step: the model suggests plan steps as data. Code checks them or falls back to its own. */
export async function suggestSteps(chat: ChatFn, title: string, dueDate: string | undefined, ctx: ParseContext): Promise<string[] | null> {
  const messages: LLMMessage[] = [
    {
      role: "system",
      content: `Suggest 3 to 5 short, concrete steps for reaching a goal. Each step is a few words, in order, starting with a verb. Answer with one line of JSON: {"steps": ["...", "..."]}. Today is ${isoOf(ctx.today)}.`,
    },
    { role: "user", content: `Goal: ${title}${dueDate ? `\nDeadline: ${dueDate}` : ""}` },
  ];
  try {
    return cleanSteps(await chat(messages, { temperature: 0.2, maxTokens: 160, grammar: STEPS_GRAMMAR, jsonSchema: STEPS_JSON_SCHEMA }));
  } catch {
    return null;
  }
}

/** Reads and vets a list of steps: 3 to 5, short, no duplicates, no links or numbers-only lines. */
export function cleanSteps(reply: string): string[] | null {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let steps: unknown;
  try {
    steps = (JSON.parse(reply.slice(start, end + 1)) as { steps?: unknown }).steps;
  } catch {
    return null;
  }
  if (!Array.isArray(steps)) return null;
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const s of steps) {
    if (typeof s !== "string") continue;
    const t = s.replace(/\s+/g, " ").trim().replace(/[.;,]+$/, "");
    const key = t.toLowerCase();
    if (t.length < 4 || t.length > 70 || /https?:|www\.|^\d+$/i.test(t) || seen.has(key)) continue;
    seen.add(key);
    clean.push(t.charAt(0).toUpperCase() + t.slice(1));
  }
  return clean.length >= 3 && clean.length <= 5 ? clean : null;
}
