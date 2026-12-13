import { money } from "../utils/shortcuts";
import { evaluateExpression } from "./expression";
import { type DayRange, resolvePeriod, unitsIn } from "./period";
import type { CalcItem, CalcResult, CalcRow, CalcSpec } from "./spec";

export interface CalcContext {
  /** The user's local "now"; relative periods ("last month") are worked out from it. */
  today: Date;
  /** ISO currency code for money in the answer. Plain numbers when omitted. */
  currency?: string;
}

type Failure = Extract<CalcResult, { ok: false }>;
const fail = (reason: Failure["reason"], message: string): Failure => ({ ok: false, reason, message });

const norm = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Finds which of the user's real names (categories or merchants) the model meant. Exact first, then a
 * single name that contains the words given or is contained in them ("food" -> "Food & Dining").
 * More than one possible match is reported as no match rather than guessed.
 */
export function matchName(input: string, known: readonly string[]): { match: string | null; candidates: string[] } {
  const wanted = norm(input);
  if (!wanted) return { match: null, candidates: [] };
  const exact = known.find((k) => norm(k) === wanted);
  if (exact) return { match: exact, candidates: [exact] };
  const wantedWords = wanted.split(" ");
  const candidates = known.filter((k) => {
    const words = norm(k).split(" ");
    return wantedWords.every((w) => words.includes(w)) || words.every((w) => wantedWords.includes(w));
  });
  return { match: candidates.length === 1 ? candidates[0] : null, candidates };
}

const distinct = (values: (string | undefined)[]): string[] => [...new Set(values.filter((v): v is string => !!v))];

const within = (rows: readonly CalcRow[], range: DayRange) => rows.filter((r) => r.date >= range.from && r.date <= range.to);
const sum = (rows: readonly CalcRow[]) => rows.reduce((acc, r) => acc + r.amount, 0);

const measureWord = { expense: "spending", income: "income", net: "net (income minus spending)" } as const;

/** Money, percent or plain number as text. */
function show(value: number, unit: "money" | "percent" | "count" | "number", currency?: string): string {
  if (unit === "money") return money(value, currency);
  if (unit === "percent") return `${Math.round(value * 10) / 10}%`;
  if (unit === "count") return Math.round(value).toLocaleString("en-IN");
  return (Math.round(value * 100) / 100).toLocaleString("en-IN");
}

/** The value of one measure over one span, for the rows that match `category`. */
function measureValue(rows: readonly CalcRow[], range: DayRange, measure: "expense" | "income" | "net", category?: string) {
  const inside = within(rows, range).filter((r) => !category || r.category === category);
  const income = sum(inside.filter((r) => r.type === "income"));
  const expense = sum(inside.filter((r) => r.type === "expense"));
  const value = measure === "income" ? income : measure === "expense" ? expense : income - expense;
  const used = inside.filter((r) => (measure === "net" ? true : r.type === measure)).length;
  return { value, used };
}

/**
 * Runs a validated spec over the user's transactions. Pure: the same inputs always give the same
 * answer, and every number in it comes from the rows. The rows are expected to be the ones the user
 * is looking at (for example the current work/personal context).
 */
export function runCalc(spec: CalcSpec, rows: readonly CalcRow[], ctx: CalcContext): CalcResult {
  const { currency } = ctx;

  if (spec.op === "unsupported") return fail("unsupported", "That isn't something I can calculate from your transactions.");

  if (spec.op === "calc") {
    const result = evaluateExpression(spec.expr);
    if (!result.ok) return fail("bad_expression", result.reason);
    const shown = show(result.value, "number");
    return {
      ok: true,
      op: "calc",
      value: result.value,
      unit: "number",
      rowsUsed: 0,
      steps: [`${spec.expr.trim()} = ${shown}`],
      caption: "Plain arithmetic",
      text: `${spec.expr.trim()} = ${shown}`,
    };
  }

  const categories = distinct(rows.map((r) => r.category));
  const merchants = distinct(rows.map((r) => r.merchant));

  const findCategory = (name: string): { category: string } | Failure => {
    const { match, candidates } = matchName(name, categories);
    if (match) return { category: match };
    const hint = candidates.length > 1 ? `That could be ${candidates.slice(0, 4).join(", ")}.` : `Your categories include ${categories.slice(0, 8).join(", ")}.`;
    return fail("unknown_category", `I couldn't tell which category "${name}" is. ${hint}`);
  };

  const range = (period: Parameters<typeof resolvePeriod>[0]): DayRange | Failure =>
    resolvePeriod(period, ctx.today) ?? fail("invalid", "I couldn't work out those dates.");

  const main = range("period" in spec ? spec.period : "this_month");
  if ("ok" in main) return main;

  if (spec.op === "share") {
    const c = findCategory(spec.category);
    if ("ok" in c) return c;
    const total = measureValue(rows, main, "expense");
    const part = measureValue(rows, main, "expense", c.category);
    if (total.value <= 0) return fail("no_data", `You have no spending in ${main.label}.`);
    const value = (part.value / total.value) * 100;
    const text = `${c.category} was ${show(value, "percent")} of your spending in ${main.label} (${show(part.value, "money", currency)} of ${show(total.value, "money", currency)}).`;
    return {
      ok: true, op: "share", value, unit: "percent", rowsUsed: part.used,
      steps: [`${c.category}: ${show(part.value, "money", currency)} from ${part.used} transactions`, `All spending: ${show(total.value, "money", currency)}`, `${part.value} / ${total.value} × 100`],
      caption: `${c.category} · share of spending · ${main.label}`,
      text,
    };
  }

  if (spec.op === "change") {
    const c = spec.category ? findCategory(spec.category) : null;
    if (c && "ok" in c) return c;
    const category = c?.category;
    const before = range(spec.versus);
    if ("ok" in before) return before;
    const now = measureValue(rows, main, spec.measure, category);
    const then = measureValue(rows, before, spec.measure, category);
    if (then.value === 0) return fail("no_baseline", `I have nothing to compare with in ${before.label}.`);
    const value = ((now.value - then.value) / Math.abs(then.value)) * 100;
    const what = `${category ? `${category} ` : ""}${measureWord[spec.measure]}`;
    const dir = value > 0 ? "went up" : value < 0 ? "went down" : "did not change";
    const amount = value === 0 ? "" : ` ${show(Math.abs(value), "percent")}`;
    return {
      ok: true, op: "change", value, unit: "percent", rowsUsed: now.used + then.used,
      items: [{ name: main.label, value: now.value }, { name: before.label, value: then.value }],
      steps: [`${main.label}: ${show(now.value, "money", currency)}`, `${before.label}: ${show(then.value, "money", currency)}`, `(${now.value} − ${then.value}) / ${Math.abs(then.value)} × 100`],
      caption: `${category ?? "All categories"} · ${spec.measure} · ${main.label} vs ${before.label}`,
      text: `Your ${what} ${dir}${amount} in ${main.label} compared with ${before.label} (${show(now.value, "money", currency)} vs ${show(then.value, "money", currency)}).`,
    };
  }

  if (spec.op === "top") {
    const inside = within(rows, main).filter((r) => r.type === spec.measure);
    if (!inside.length) return fail("no_data", `You have no ${measureWord[spec.measure]} in ${main.label}.`);
    const groups = new Map<string, number>();
    for (const r of inside) {
      const name = spec.by === "category" ? r.category : spec.by === "merchant" ? r.merchant?.trim() || "Unknown" : r.date;
      groups.set(name, (groups.get(name) ?? 0) + r.amount);
    }
    const n = spec.n ?? 1;
    const items: CalcItem[] = [...groups.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name))
      .slice(0, n);
    const list = items.map((i) => `${i.name} ${show(i.value, "money", currency)}`).join(", ");
    const noun = spec.by === "day" ? "days" : spec.by === "merchant" ? "merchants" : "categories";
    return {
      ok: true, op: "top", value: items[0].value, unit: "money", items, rowsUsed: inside.length,
      steps: items.map((i) => `${i.name}: ${show(i.value, "money", currency)}`),
      caption: `Top ${n} ${noun} · ${spec.measure} · ${main.label}`,
      text: n === 1 ? `Your biggest ${spec.by} for ${measureWord[spec.measure]} in ${main.label} was ${list}.` : `Your top ${items.length} ${noun} for ${measureWord[spec.measure]} in ${main.label}: ${list}.`,
    };
  }

  if (spec.op === "whatif") {
    const c = findCategory(spec.category);
    if ("ok" in c) return c;
    const base = measureValue(rows, main, "expense", c.category);
    if (base.value <= 0) return fail("no_data", `You have no ${c.category} spending in ${main.label}.`);
    const delta = (base.value * spec.percent) / 100;
    const after = spec.direction === "cut" ? base.value - delta : base.value + delta;
    const verb = spec.direction === "cut" ? "save" : "add";
    return {
      ok: true, op: "whatif", value: delta, unit: "money", rowsUsed: base.used,
      items: [{ name: "Now", value: base.value }, { name: "After", value: after }],
      steps: [`${c.category} in ${main.label}: ${show(base.value, "money", currency)}`, `${spec.percent}% of that: ${show(delta, "money", currency)}`, `After: ${show(after, "money", currency)}`],
      caption: `${c.category} · ${spec.direction} ${spec.percent}% · ${main.label}`,
      text: `${spec.direction === "cut" ? "Cutting" : "Raising"} ${c.category} by ${spec.percent}% would ${verb} about ${show(delta, "money", currency)} over ${main.label} (${show(base.value, "money", currency)} → ${show(after, "money", currency)}).`,
    };
  }

  // sum, avg, count, min, max
  let category: string | undefined;
  if (spec.category) {
    const c = findCategory(spec.category);
    if ("ok" in c) return c;
    category = c.category;
  }
  let merchant: string | undefined;
  if (spec.merchant) {
    const { match } = matchName(spec.merchant, merchants);
    if (!match) return fail("unknown_merchant", `I couldn't find "${spec.merchant}" in your transactions.`);
    merchant = match;
  }
  if (spec.measure === "net" && (spec.op === "count" || spec.op === "min" || spec.op === "max" || (spec.op === "avg" && !spec.per))) {
    return fail("invalid", "Net (income minus spending) can only be totalled, or averaged over days, weeks or months.");
  }

  const inside = within(rows, main).filter((r) => (!category || r.category === category) && (!merchant || r.merchant === merchant));
  const typed = spec.measure === "net" ? inside : inside.filter((r) => r.type === spec.measure);
  const where = `${category ?? "All categories"}${merchant ? ` · ${merchant}` : ""} · ${spec.measure} · ${main.label}`;
  const scope = `${category ? ` on ${category}` : ""}${merchant ? ` at ${merchant}` : ""}`;
  const verb = spec.measure === "income" ? "earned" : "spent";
  const total = spec.measure === "net" ? sum(inside.filter((r) => r.type === "income")) - sum(inside.filter((r) => r.type === "expense")) : sum(typed);
  const empty = `You have no ${spec.measure === "income" ? "income" : "spending"}${scope} in ${main.label}.`;

  if (spec.op === "sum") {
    if (!typed.length) return fail("no_data", empty);
    const text = spec.measure === "net"
      ? `Your net (income minus spending)${scope} was ${show(total, "money", currency)} in ${main.label}.`
      : `You ${verb} ${show(total, "money", currency)}${scope} in ${main.label}.`;
    return { ok: true, op: "sum", value: total, unit: "money", rowsUsed: typed.length, steps: [`${typed.length} transactions add up to ${show(total, "money", currency)}`], caption: where, text };
  }

  if (spec.op === "count") {
    if (!typed.length) return fail("no_data", empty);
    return {
      ok: true, op: "count", value: typed.length, unit: "count", rowsUsed: typed.length,
      steps: [`${typed.length} matching transactions`], caption: where,
      text: `You had ${typed.length} ${spec.measure === "income" ? "income" : "spending"} transaction${typed.length === 1 ? "" : "s"}${scope} in ${main.label}.`,
    };
  }

  if (spec.op === "min" || spec.op === "max") {
    if (!typed.length) return fail("no_data", empty);
    const pick = typed.reduce((best, r) => (spec.op === "max" ? (r.amount > best.amount ? r : best) : r.amount < best.amount ? r : best));
    const who = pick.merchant ? ` at ${pick.merchant}` : "";
    return {
      ok: true, op: spec.op, value: pick.amount, unit: "money", rowsUsed: typed.length,
      steps: [`Looked at ${typed.length} transactions`, `${spec.op === "max" ? "Largest" : "Smallest"}: ${show(pick.amount, "money", currency)} on ${pick.date}${who} (${pick.category})`],
      caption: where,
      text: `Your ${spec.op === "max" ? "largest" : "smallest"} ${spec.measure === "income" ? "income" : "expense"}${scope} in ${main.label} was ${show(pick.amount, "money", currency)} on ${pick.date}${who}.`,
    };
  }

  // avg
  if (!typed.length) return fail("no_data", empty);
  if (spec.per) {
    const units = unitsIn(main, spec.per);
    const value = total / units;
    const unitWord = spec.per === "day" ? "day" : spec.per;
    const unitsText = `${Math.round(units * 10) / 10} ${unitWord}${Math.abs(units - 1) < 0.05 ? "" : "s"}`;
    return {
      ok: true, op: "avg", value, unit: "money", rowsUsed: typed.length,
      steps: [`Total: ${show(total, "money", currency)} from ${typed.length} transactions`, `${unitsText} in ${main.label}`, `${total} / ${Math.round(units * 100) / 100}`],
      caption: `${where} · per ${spec.per}`,
      text: `On average you ${spec.measure === "net" ? "netted" : verb} ${show(value, "money", currency)} a ${spec.per}${spec.measure === "net" ? "" : scope} in ${main.label} (${show(total, "money", currency)} over ${unitsText}).`,
    };
  }
  const value = total / typed.length;
  return {
    ok: true, op: "avg", value, unit: "money", rowsUsed: typed.length,
    steps: [`Total: ${show(total, "money", currency)}`, `Transactions: ${typed.length}`, `${total} / ${typed.length}`],
    caption: `${where} · per transaction`,
    text: `Your average ${spec.measure === "income" ? "income" : "expense"}${scope} in ${main.label} was ${show(value, "money", currency)} across ${typed.length} transaction${typed.length === 1 ? "" : "s"}.`,
  };
}
