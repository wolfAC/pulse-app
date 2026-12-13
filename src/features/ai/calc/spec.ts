import { z } from "zod";

/**
 * What the model is allowed to ask for. The model only picks WHAT to calculate; code decides HOW
 * (dates, names, refunds, rounding). Anything outside this vocabulary fails validation and the
 * question goes to the ordinary answer path instead.
 */

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const RELATIVE_PERIODS = [
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "last_7_days",
  "last_30_days",
  "this_month",
  "last_month",
  "this_year",
  "last_year",
] as const;

export const periodSchema = z.union([
  z.enum(RELATIVE_PERIODS),
  z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM") }).strict(),
  z.object({ from: date, to: date }).strict(),
]);
export type Period = z.infer<typeof periodSchema>;

const measure = z.enum(["expense", "income", "net"]);
const name = z.string().trim().min(1).max(60);

export const calcSpecSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.enum(["sum", "avg", "count", "min", "max"]),
    measure,
    category: name.optional(),
    merchant: name.optional(),
    period: periodSchema,
    /** For `avg`: divide by units of time instead of by the number of transactions. */
    per: z.enum(["day", "week", "month"]).optional(),
  }),
  z.object({ op: z.literal("share"), category: name, period: periodSchema }),
  z.object({
    op: z.literal("change"),
    measure,
    category: name.optional(),
    period: periodSchema,
    versus: periodSchema,
  }),
  z.object({
    op: z.literal("top"),
    by: z.enum(["category", "merchant", "day"]),
    measure: z.enum(["expense", "income"]),
    period: periodSchema,
    n: z.number().int().min(1).max(5).optional(),
  }),
  z.object({
    op: z.literal("whatif"),
    category: name,
    direction: z.enum(["cut", "raise"]),
    percent: z.number().gt(0).max(1000),
    period: periodSchema,
  }),
  z.object({ op: z.literal("calc"), expr: z.string().min(1).max(120) }),
  z.object({ op: z.literal("unsupported") }),
]);
export type CalcSpec = z.infer<typeof calcSpecSchema>;

/** One transaction as the calculator sees it. `date` is the local day, YYYY-MM-DD. */
export interface CalcRow {
  date: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  merchant?: string;
}

export type CalcUnit = "money" | "percent" | "count" | "number";

export interface CalcItem {
  name: string;
  value: number;
}

export type CalcFailure =
  | "unsupported"
  | "invalid"
  | "unknown_category"
  | "unknown_merchant"
  | "bad_expression"
  | "no_data"
  | "no_baseline";

export type CalcResult =
  | {
      ok: true;
      op: CalcSpec["op"];
      value: number;
      unit: CalcUnit;
      items?: CalcItem[];
      rowsUsed: number;
      /** How the answer was reached, for "Show calculation". */
      steps: string[];
      /** How the question was understood, shown under the answer. */
      caption: string;
      /** The answer, written by code from a template. */
      text: string;
    }
  | { ok: false; reason: CalcFailure; message: string };

/** Parses model output (already JSON) into a spec, or says why it isn't one. */
export function parseCalcSpec(input: unknown): { ok: true; spec: CalcSpec } | { ok: false; message: string } {
  const parsed = calcSpecSchema.safeParse(input);
  if (parsed.success) return { ok: true, spec: parsed.data };
  const first = parsed.error.issues[0];
  return { ok: false, message: `${first.path.join(".") || "spec"}: ${first.message}` };
}
