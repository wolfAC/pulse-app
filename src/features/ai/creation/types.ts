/**
 * Guided creation by chat. The model only turns words into data (`ActionSpec.fields`); everything
 * else here is plain code: reading the obvious parts of a sentence, deciding what is missing,
 * asking for it, building the plan and validating before anything is saved.
 */

export type FieldKind = "text" | "date" | "number" | "time" | "month" | { enum: readonly string[] };

export interface FieldSpec {
  key: string;
  label: string;
  kind: FieldKind;
  /** Nothing can be saved without it. */
  required: boolean;
  /** Short question the assistant asks when the field is missing. Empty when it is asked together with `askedWith`. */
  question: string;
  /** Asked in the same question as this other field, so the user answers once. */
  askedWith?: string;
  /** What to put in this field, for the model prompt. */
  hint?: string;
  /** Words that point at this field in a typed fix ("make the limit 5000"). */
  mention?: RegExp;
  /** Allowed values the assistant lists when it asks (a budget's categories). */
  choices?: (ctx: ParseContext) => readonly string[];
  /** Unit shown next to a number on the card ("minutes"). */
  unit?: string;
  /** A short text (a unit like "mg"): on the card it shares a row with the field next to it instead of taking the full width. */
  short?: boolean;
}

export interface ParseContext {
  today: Date;
  /** Default for fields that depend on the active work/personal switch. */
  defaultContext: "work" | "personal";
  /** The user's expense categories, for trackers that file things under one (budgets). */
  categories?: readonly string[];
}

export type Args = Record<string, string | undefined>;

export interface PlanValues {
  args: Args;
  /** Steps of the plan, editable on the card. */
  items: string[];
}

export type ValidateResult = { ok: true } | { ok: false; error: string };

export interface ActionSpec {
  name: string;
  /** Singular noun for messages: "goal". */
  noun: string;
  /** One line for the model prompt. */
  description: string;
  fields: readonly FieldSpec[];
  /** True when the plan has steps the user can edit (goals). Others show only their fields. */
  planned: boolean;
  /** Values filled in when the user did not say them, so the card is complete. */
  defaults?(ctx: ParseContext, args: Args): Args;
  /** Does this sentence ask to create one of these? Code decides; the model is not consulted. */
  matches(text: string): boolean;
  /** What code can read straight from the first sentence. */
  fromText(text: string, ctx: ParseContext): Args;
  /** What code can read from a reply to a question about `field`. */
  fromAnswer(field: string, text: string, ctx: ParseContext): Args;
  /** A fix typed while the plan card is open ("make it high priority"). Empty when nothing was recognised. */
  fromCorrection(text: string, ctx: ParseContext): Args;
  /** Ready-made plan steps from the values; always works without a model. */
  buildItems(args: Args, ctx: ParseContext): string[];
  validate(args: Args, items: string[]): ValidateResult;
  /** One-line summary of what was saved or cancelled. */
  describe(args: Args): string;
}

/** Words that mean "no, leave that one out" when a question is answered. */
export const SKIP_WORDS = /^(?:skip|no|none|nope|nothing|no deadline|not now|later|n\/a|don'?t (?:know|care)|any)\b/i;
export const CANCEL_WORDS = /^(?:cancel|stop|never ?mind|forget (?:it|that)|abort|quit|no thanks)\b/i;
export const CONFIRM_WORDS = /^(?:yes|yep|yeah|ok|okay|sure|save(?: it)?|confirm|looks good|go ahead|do it|create it|that'?s right|correct)\b/i;
