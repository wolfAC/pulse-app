import { formatShort, isIsoDate, parseDate } from "../dates";
import type { ActionSpec, Args, FieldSpec } from "../types";
import { answerWith, cap, cleanName, compact, correctWith, parseAmount, parseMinutes, parseWithUnit, pickEnum, requireFields, today, type FieldReader } from "./shared";

const METRICS = ["sleep", "steps", "calories", "water", "heart_rate", "weight"] as const;
const WORKOUTS = ["running", "cycling", "swimming", "strength", "yoga", "hiit", "walking", "other"] as const;
const FREQUENCIES = ["daily", "twice_daily", "weekly"] as const;
const NOT_A_QUESTION = (t: string) => !/^\W*(?:how|what|why|where|when|which)\b/i.test(t);
const LEADING = "(?:(?:hey|hi|please|can you|could you|would you|i (?:want|need|would like|'d like) (?:you )?to|let'?s|help me)\\s+)*";

const num = (n: number | undefined) => (n === undefined ? undefined : String(n));
const dateOf: FieldReader = (_k, text, ctx) => parseDate(text, ctx.today) ?? undefined;
const bareNumber = (text: string) => /^\s*(\d+(?:\.\d+)?)\s*[a-z%]*\s*$/i.exec(text)?.[1];

// ---------- vitals ----------

const METRIC_WORDS: Record<string, RegExp> = {
  sleep: /\b(?:sleep|slept|sleeping)\b/i,
  steps: /\bsteps?\b/i,
  calories: /\b(?:calories|kcal)\b/i,
  water: /\b(?:water|drank|hydration)\b/i,
  heart_rate: /\b(?:heart\s?rate|pulse|bpm)\b/i,
  weight: /\b(?:weigh(?:ed|t)?|kgs?)\b/i,
};

const VITAL_FIELDS: readonly FieldSpec[] = [
  { key: "metricType", label: "Measurement", kind: { enum: METRICS }, required: true, question: "What do you want to log: sleep, steps, calories, water, heart rate or weight?", hint: "sleep, steps, calories, water, heart_rate or weight" },
  { key: "value", label: "Value", kind: "number", required: true, question: "What is the reading?", hint: "the number the user gives" },
  { key: "date", label: "Date", kind: "date", required: false, question: "", hint: "YYYY-MM-DD, only if the message says a day", mention: /\b(?:date|day|on|yesterday|today)\b/i },
];

const readVital: FieldReader = (key, text, ctx) => {
  if (key === "metricType") return pickEnum(text, METRIC_WORDS);
  if (key === "value") return num(parseAmount(text.replace(/\b(?:yesterday|today)\b/gi, ""), { units: true })) ?? bareNumber(text);
  if (key === "date") return dateOf(key, text, ctx);
  return undefined;
};

export const vitalAction: ActionSpec = {
  name: "log_health",
  noun: "health reading",
  description: "Log a health reading: sleep hours, steps, calories, water, heart rate or weight.",
  fields: VITAL_FIELDS,
  planned: false,
  defaults: (ctx) => ({ date: today(ctx) }),
  matches: (text) =>
    NOT_A_QUESTION(text) &&
    (/\b(?:log|record|add|track|note)\b[^.?!\n]{0,30}?\b(?:sleep|steps|calories|water|heart\s?rate|pulse|weight)\b/i.test(text) ||
      /\bi\s+(?:slept|weigh(?:ed)?|drank)\s+\d/i.test(text)),
  fromText: (text, ctx) => compact({ metricType: readVital("metricType", text, ctx), value: readVital("value", text, ctx), date: readVital("date", text, ctx) }),
  fromAnswer: answerWith(VITAL_FIELDS, readVital),
  fromCorrection: correctWith(VITAL_FIELDS, readVital),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(VITAL_FIELDS, args);
    if (missing) return { ok: false, error: missing };
    const v = Number(args.value);
    if (!(v > 0) || v > 100000) return { ok: false, error: "Enter a reading above zero." };
    if (args.date && !isIsoDate(args.date)) return { ok: false, error: "That date isn't valid." };
    return { ok: true };
  },
  describe: (args) => `${cap((args.metricType ?? "reading").replace("_", " "))} ${args.value ?? "?"}${args.date ? ` on ${formatShort(args.date)}` : ""}`,
};

// ---------- workouts ----------

const WORKOUT_WORDS: Record<string, RegExp> = {
  running: /\b(?:run|ran|running|jog\w*)\b|^\W*iran(?=\s+\d)/i,
  cycling: /\b(?:cycl\w*|bike|biking|rode)\b/i,
  swimming: /\bswim\w*|\bswam\b/i,
  strength: /\b(?:strength|weights?|lifting|gym)\b/i,
  yoga: /\byoga\b/i,
  hiit: /\bhiit\b/i,
  walking: /\bwalk\w*\b/i,
  other: /\bother\b/i,
};

const WORKOUT_FIELDS: readonly FieldSpec[] = [
  { key: "type", label: "Type", kind: { enum: WORKOUTS }, required: true, question: "What kind of workout was it: running, cycling, swimming, strength, yoga, hiit, walking or other?", hint: "the kind of workout" },
  { key: "duration", label: "Duration", kind: "number", required: true, question: "How long was it, in minutes?", hint: "minutes", unit: "minutes", mention: /\b(?:duration|minutes?|mins?|hours?|long)\b/i },
  { key: "name", label: "Name", kind: "text", required: false, question: "", hint: "a short name, only if the user gives one", mention: /\bname\b/i },
  { key: "caloriesBurned", label: "Calories burned", kind: "number", required: false, question: "", hint: "only if the message says calories", mention: /\bcalor|kcal\b/i },
  { key: "distance", label: "Distance", kind: "number", required: false, question: "", hint: "kilometres, only if the message says a distance", unit: "km", mention: /\b(?:distance|km|kilomet\w+|miles?)\b/i },
  { key: "date", label: "Date", kind: "date", required: false, question: "", hint: "YYYY-MM-DD, only if the message says a day", mention: /\b(?:date|day|on|yesterday|today)\b/i },
];

const readWorkout: FieldReader = (key, text, ctx) => {
  if (key === "type") return pickEnum(text, WORKOUT_WORDS);
  if (key === "duration") return num(parseMinutes(text)) ?? bareNumber(text);
  if (key === "caloriesBurned") return num(parseWithUnit(text, /k?cal(?:ories)?\b/));
  if (key === "distance") {
    const km = parseWithUnit(text, /(?:km|kms|kilomet\w+)\b/);
    const mi = parseWithUnit(text, /(?:mi|miles?)\b/, 1.609);
    return num(km ?? (mi === undefined ? undefined : Math.round(mi * 10) / 10));
  }
  if (key === "date") return dateOf(key, text, ctx);
  if (key === "name") return undefined;
  return undefined;
};

export const workoutAction: ActionSpec = {
  name: "log_workout",
  noun: "workout",
  description: "Log a workout: running, cycling, swimming, strength, yoga, hiit, walking or other, with its duration.",
  fields: WORKOUT_FIELDS,
  planned: false,
  defaults: (ctx, args) => ({ date: today(ctx), caloriesBurned: "0", name: cap(args.type ?? "other") }),
  matches: (text) =>
    NOT_A_QUESTION(text) &&
    (new RegExp(`^\\W*${LEADING}(?:log|add|record|track|create)\\b[^.?!\\n]{0,30}?\\b(?:workout|exercise|training session|gym session)\\b`, "i").test(text) ||
      /\blog\b[^.?!\n]{0,20}?\b(?:run|walk|swim|ride|yoga|hiit)\b/i.test(text) ||
      /\bi\s+(?:ran|jogged|cycled|swam)\b[^.?!\n]{0,25}\d/i.test(text) ||
      // Speech-to-text often hears "I ran 5 km" as "Iran 5 km".
      /^\W*iran\s+\d/i.test(text)),
  fromText: (text, ctx) =>
    compact({
      type: readWorkout("type", text, ctx),
      duration: readWorkout("duration", text, ctx),
      caloriesBurned: readWorkout("caloriesBurned", text, ctx),
      distance: readWorkout("distance", text, ctx),
      date: readWorkout("date", text, ctx),
    }),
  fromAnswer: answerWith(WORKOUT_FIELDS, readWorkout),
  fromCorrection: correctWith(WORKOUT_FIELDS, readWorkout, "name"),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(WORKOUT_FIELDS, args);
    if (missing) return { ok: false, error: missing };
    const d = Number(args.duration);
    if (!(d > 0) || d > 1440) return { ok: false, error: "Duration must be between 1 and 1440 minutes." };
    if (args.caloriesBurned && !(Number(args.caloriesBurned) >= 0)) return { ok: false, error: "Calories can't be negative." };
    if (args.distance && !(Number(args.distance) >= 0)) return { ok: false, error: "Distance can't be negative." };
    if ((args.name ?? "").length > 100) return { ok: false, error: "Keep the name under 100 characters." };
    if (args.date && !isIsoDate(args.date)) return { ok: false, error: "That date isn't valid." };
    return { ok: true };
  },
  describe: (args) => `${cap(args.type ?? "workout")}, ${args.duration ?? "?"} min${args.distance ? `, ${args.distance} km` : ""}`,
};

// ---------- medicines ----------

const UNIT = "mg|mcg|µg|g|ml|iu|units?|tablets?|pills?|capsules?|drops?|puffs?";
const DOSE = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNIT})\\b`, "i");

const MEDICINE_FIELDS: readonly FieldSpec[] = [
  { key: "name", label: "Medicine", kind: "text", required: true, question: "What is the medicine called?", hint: "the medicine's name" },
  { key: "dose", label: "Dose", kind: "number", required: true, question: "What is the dose, for example 500 mg?", hint: "the number part of the dose" },
  { key: "unit", label: "Unit", kind: "text", short: true, required: true, askedWith: "dose", question: "What is the unit (mg, ml, tablet)?", hint: "the unit of the dose, like mg", mention: /\bunit\b/i },
  {
    key: "frequency",
    label: "How often",
    kind: { enum: FREQUENCIES },
    required: false,
    question: "How often: daily, twice daily or weekly? Say \"skip\" for daily.",
    hint: "only if the message says how often",
  },
  // Filled from a scanned prescription (after food, three times a day...); never asked in a conversation.
  { key: "notes", label: "Notes", kind: "text", required: false, question: "", hint: "extra directions like after food" },
];

const readMedicine: FieldReader = (key, text) => {
  if (key === "dose") return DOSE.exec(text)?.[1] ?? bareNumber(text);
  if (key === "unit") return DOSE.exec(text)?.[2]?.toLowerCase() ?? (new RegExp(`^\\s*(${UNIT})\\s*$`, "i").exec(text)?.[1]?.toLowerCase());
  if (key === "frequency")
    return pickEnum(text, {
      twice_daily: /\b(?:twice|two times|2\s*x|2 times|bid)\b/i,
      weekly: /\b(?:weekly|once a week|every week)\b/i,
      daily: /\b(?:daily|once a day|every day|each day|everyday)\b/i,
    });
  if (key === "name") return cleanName(text.replace(DOSE, "").replace(/[,;]?\s*\b(?:twice(?: a day| daily)?|two times(?: a day)?|once a day|every day|each day|daily|weekly|once a week|every week)\b/gi, ""), 100, 2);
  return undefined;
};

export const medicineAction: ActionSpec = {
  name: "add_medicine",
  noun: "medicine",
  description: "Add a medicine to the user's own medicine list, with its dose and how often it is taken.",
  fields: MEDICINE_FIELDS,
  planned: false,
  defaults: () => ({ frequency: "daily" }),
  matches: (text) => NOT_A_QUESTION(text) && /\b(?:add|create|set\s?up|start|log)\b[^.?!\n]{0,25}?\b(?:medicine|medication|tablet|pill)s?\b/i.test(text),
  fromText(text, ctx) {
    const lead = text.match(new RegExp(`^\\W*${LEADING}(?:add|create|set\\s?up|start|log)\\s+(?:an?|my|the|new)?\\s*(?:new\\s+)?(?:medicine|medication|tablet|pill)s?\\b`, "i"));
    return compact({
      name: lead ? readMedicine("name", text.slice(lead[0].length), ctx) : undefined,
      dose: readMedicine("dose", text, ctx),
      unit: readMedicine("unit", text, ctx),
      frequency: readMedicine("frequency", text, ctx),
    });
  },
  // The name answer often carries the rest ("Metformin 500 mg twice a day"), so read those too.
  fromAnswer(field, text, ctx) {
    const read = answerWith(MEDICINE_FIELDS, (key, t, c) => (key === "dose" || key === "unit" || key === "name" || key === "frequency" ? readMedicine(key, t, c) : undefined));
    const own = read(field, text, ctx);
    if (field !== "name") return own;
    return compact({ dose: readMedicine("dose", text, ctx), unit: readMedicine("unit", text, ctx), frequency: readMedicine("frequency", text, ctx), ...own });
  },
  fromCorrection: correctWith(MEDICINE_FIELDS, readMedicine),
  buildItems: () => [],
  validate(args: Args) {
    const missing = requireFields(MEDICINE_FIELDS, args);
    if (missing) return { ok: false, error: missing };
    if ((args.name ?? "").length > 100) return { ok: false, error: "Keep the name under 100 characters." };
    if ((args.notes ?? "").length > 100) return { ok: false, error: "Keep the notes under 100 characters." };
    if (!(Number(args.dose) > 0)) return { ok: false, error: "The dose must be more than zero." };
    return { ok: true };
  },
  describe: (args) => `${args.name ?? "Medicine"} ${args.dose ?? ""} ${args.unit ?? ""}, ${(args.frequency ?? "daily").replace("_", " ")}`.replace(/\s+/g, " "),
};

