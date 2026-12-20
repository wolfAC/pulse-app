import { CANCEL_WORDS, CONFIRM_WORDS, SKIP_WORDS, type ActionSpec, type Args, type FieldSpec, type ParseContext } from "./types";

/**
 * One guided creation, as plain data. All functions are pure: they take the session and what the
 * user said and return what to do next, so the whole flow is testable without a model or a screen.
 */
export interface Session {
  action: string;
  args: Args;
  /** Fields already put to the user (a field asked together with another counts too). */
  asked: string[];
  /** Fields the user chose to leave out. */
  skipped: string[];
  /** The field the last question was about. */
  waitingOn: string | null;
  /** Times the current question was not understood. */
  retries: number;
  /** Plan steps; null until the plan is built. */
  items: string[] | null;
  stage: "collecting" | "review";
}

export type Turn =
  | { kind: "ask"; session: Session; question: string }
  | { kind: "review"; session: Session; /** What a typed correction changed, for the reply. */ changed?: string[]; note?: string }
  | { kind: "confirm"; session: Session }
  | { kind: "cancel" };

const MAX_RETRIES = 2;

/** Applies a patch to the values; an empty string removes a value. */
export function merge(args: Args, patch: Args): Args {
  const out: Args = { ...args };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === "") delete out[key];
    else out[key] = value;
  }
  return out;
}

const fieldOf = (spec: ActionSpec, key: string): FieldSpec | undefined => spec.fields.find((f) => f.key === key);
const has = (args: Args, key: string) => (args[key] ?? "").trim() !== "";
/** The field plus any field that is asked in the same question. */
const group = (spec: ActionSpec, key: string) => [key, ...spec.fields.filter((f) => f.askedWith === key).map((f) => f.key)];

/** Works out what to do now: ask for the next missing thing, or move to the review. */
export function nextTurn(spec: ActionSpec, session: Session, ctx: ParseContext, prefix = ""): Turn {
  const missingRequired = spec.fields.find((f) => f.required && !has(session.args, f.key));
  const askable = spec.fields.find(
    (f) => !f.required && f.question && !has(session.args, f.key) && !session.asked.includes(f.key) && !session.skipped.includes(f.key),
  );
  // A question that was not understood is asked once more before moving on.
  const retry =
    session.retries > 0 && session.waitingOn && !has(session.args, session.waitingOn) && !session.skipped.includes(session.waitingOn)
      ? fieldOf(spec, session.waitingOn)
      : undefined;
  const field = missingRequired ?? retry ?? askable;
  if (field) {
    const asked = [...new Set([...session.asked, ...group(spec, field.key)])];
    const next: Session = { ...session, asked, waitingOn: field.key, retries: (missingRequired || retry) && session.waitingOn === field.key ? session.retries : 0 };
    const options = field.choices?.(ctx) ?? [];
    const list = options.length > 0 ? ` Options: ${options.slice(0, 8).join(", ")}${options.length > 8 ? ", …" : ""}.` : "";
    return { kind: "ask", session: next, question: `${prefix}${field.question}${list}` };
  }
  const args = merge(spec.defaults?.(ctx, session.args) ?? {}, session.args);
  const items = session.items ?? spec.buildItems(args, ctx);
  return { kind: "review", session: { ...session, args, waitingOn: null, retries: 0, items, stage: "review" } };
}

/** Starts a session from the first sentence. `modelArgs` are values the model read, already checked against the sentence. */
export function startSession(spec: ActionSpec, text: string, ctx: ParseContext, modelArgs: Args = {}): Turn {
  // What code reads wins over what the model read.
  const args = merge(modelArgs, spec.fromText(text, ctx));
  return nextTurn(spec, { action: spec.name, args, asked: [], skipped: [], waitingOn: null, retries: 0, items: null, stage: "collecting" }, ctx);
}

/** The user answered the last question (or said cancel). */
export function answer(spec: ActionSpec, session: Session, text: string, ctx: ParseContext, modelArgs: Args = {}): Turn {
  const said = text.trim();
  if (CANCEL_WORDS.test(said)) return { kind: "cancel" };
  const key = session.waitingOn;
  const field = key ? fieldOf(spec, key) : undefined;
  if (!key || !field) return nextTurn(spec, session, ctx);

  if (SKIP_WORDS.test(said) && said.split(/\s+/).length <= 3 && !has(session.args, key)) {
    if (field.required) {
      return nextTurn(spec, { ...session, retries: session.retries + 1 }, ctx, `I need that one to go on, or say "cancel". `);
    }
    return nextTurn(spec, { ...session, skipped: [...session.skipped, ...group(spec, key)] }, ctx);
  }

  const read = merge(modelArgs, spec.fromAnswer(key, said, ctx));
  const gained = Object.keys(read).filter((k) => !has(session.args, k) || k === key || group(spec, key).includes(k));
  if (gained.length === 0) {
    const retries = session.retries + 1;
    if (!field.required && retries >= MAX_RETRIES) {
      return nextTurn(spec, { ...session, skipped: [...session.skipped, ...group(spec, key)] }, ctx);
    }
    return nextTurn(spec, { ...session, retries }, ctx, retries >= MAX_RETRIES ? `Sorry, I still didn't catch that (say "cancel" to stop). ` : `Sorry, I didn't catch that. `);
  }
  return nextTurn(spec, { ...session, args: merge(session.args, read), retries: 0 }, ctx);
}

/** The plan card is open and the user typed something: confirm, cancel, or fix a value. */
export function correct(spec: ActionSpec, session: Session, text: string, ctx: ParseContext, modelArgs: Args = {}): Turn {
  const said = text.trim();
  if (CANCEL_WORDS.test(said)) return { kind: "cancel" };
  if (CONFIRM_WORDS.test(said) && said.split(/\s+/).length <= 4) return { kind: "confirm", session };
  const patch = merge(modelArgs, spec.fromCorrection(said, ctx));
  const changed = Object.keys(patch).filter((k) => (patch[k] ?? "") !== (session.args[k] ?? ""));
  if (changed.length === 0) {
    return { kind: "review", session, note: `I didn't catch a change. Say "yes" to save, "cancel" to stop, or something like "make it high priority" or "change the deadline to 30 June".` };
  }
  // Steps made by code follow the new values; steps the user already edited are left alone.
  const untouched = session.items && JSON.stringify(session.items) === JSON.stringify(spec.buildItems(session.args, ctx));
  const args = merge(session.args, patch);
  const items = untouched ? spec.buildItems(args, ctx) : session.items;
  return { kind: "review", session: { ...session, args, items }, changed };
}
