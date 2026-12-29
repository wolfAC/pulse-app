import type { CalcRow } from "../calc/spec";
import { money } from "../utils/shortcuts";
import { changeText, dayText, type Found, plural, readQuestion, within } from "./question";
import { mentioned, unknownWords } from "./names";

/** Sums the search doesn't do; those are for the calculation engine. */
const OTHER_MATHS = /\b(average|avg|mean|per|percent|percentage|share|cut|reduce|if i|a (?:day|week|month))\b|%|\b(?:more than|less than|over|above|under|below) ?(?:rs\.?|₹)? ?\d/i;
/** What only the summary knows: budgets, debts, plans. */
const NOT_IN_ROWS = /\b(budgets?|savings? (?:rate|goals?)|loans?|emis?|debts?|owe[ds]?|lent|borrow\w*|subscriptions?|recurring|forecast|predict\w*|next (?:month|week|year)|will i|balance|net worth|invest\w*|commitments?|fees?)\b/i;
const SHOWN = 3;

const sum = (rows: readonly CalcRow[]) => rows.reduce((s, r) => s + r.amount, 0);
function totals(rows: readonly CalcRow[], by: (r: CalcRow) => string | undefined): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const name = by(r);
    if (name) map.set(name, (map.get(name) ?? 0) + r.amount);
  }
  return map;
}

/** Searches the transactions for what a finance question is about. Null when it isn't something they can tell. */
export function searchFinance(question: string, rows: readonly CalcRow[], ctx: { today: Date; currency?: string; preferred?: "last_month" }): Found | null {
  if (!rows.length || NOT_IN_ROWS.test(question)) return null;
  const show = (n: number) => money(n, ctx.currency);
  const asksIncome = /\b(income|earn(?:ed|ings?)?|salary|receive[ds]?|credited)\b/i.test(question);
  const mine = rows.filter((r) => r.type === (asksIncome ? "income" : "expense"));
  const asked = readQuestion(question, mine.map((r) => r.date), ctx.today, ctx.preferred);

  const { categories, payees } = mentioned(question, [...new Set(mine.map((r) => r.category))], [...new Set(mine.flatMap((r) => (r.merchant ? [r.merchant] : [])))]);
  const names = [...categories, ...payees];
  const unknown = unknownWords(question, names);
  const about = mine.filter((r) => !names.length || categories.includes(r.category) || (!!r.merchant && payees.includes(r.merchant)));
  const subject = names.length === 1 ? names[0] : names.length ? names.slice(0, 3).join(", ") : null;

  const single = /\b(payments?|purchases?|transactions?|expenses?|bills?|orders?|spends?)\b/i.test(question) && !/\bcategor/i.test(question);
  const onMoney = asksIncome || /\b(spen[dt]\w*|expenses?|pa(?:y|id)\w*|payments?|purchases?|transactions?|bought|buy|money|cost\w*|orders?|bills?|categor\w*)\b/i.test(question);
  if (!subject && !onMoney) return null;

  const inside = within(about, asked.range);
  const before = asked.before ? within(about, asked.before) : [];
  const verb = asksIncome ? "received" : "spent";
  const on = subject ? ` ${asksIncome ? "from" : "on"} ${subject}` : "";
  const one = (r: CalcRow) => `${show(r.amount)}${r.merchant ? ` ${asksIncome ? "from" : "to"} ${r.merchant}` : ""} on ${dayText(r.date)}${r.category === subject ? "" : ` (${r.category})`}`;

  // The figures, most useful first.
  const label = asksIncome ? "Income" : "Spending";
  const lines = [`${label}${on} in ${asked.range.label}: ${show(sum(inside))}, ${plural(inside.length, "payment")}`];
  if (asked.before && (before.length || asked.compare || asked.open)) {
    lines.push(`${label}${on} in ${asked.before.label}: ${show(sum(before))}, ${plural(before.length, "payment")}`);
    if (before.length || inside.length) lines.push(`Change: ${changeText(sum(inside), sum(before), show)}`);
    // What made the difference: by payee inside a category, by category otherwise.
    const by = (r: CalcRow) => (categories.length ? r.merchant : r.category);
    if (!payees.length || categories.length) {
      const now = totals(inside, by);
      const then = totals(before, by);
      const moved = [...new Set([...now.keys(), ...then.keys()])]
        .map((name) => ({ name, now: now.get(name) ?? 0, then: then.get(name) ?? 0 }))
        .filter((m) => Math.round(m.now) !== Math.round(m.then))
        .sort((a, b) => Math.abs(b.now - b.then) - Math.abs(a.now - a.then))
        .slice(0, SHOWN);
      for (const m of moved) lines.push(`${m.name}: ${show(m.now)}, before ${show(m.then)}, ${changeText(m.now, m.then, show)}`);
    }
  }
  const biggest = [...inside].sort((a, b) => b.amount - a.amount);
  for (const r of biggest.slice(0, SHOWN)) lines.push(`Big payment: ${one(r)}`);

  if (unknown.length && !subject && !asked.open) lines.unshift(`No category or payee is called: ${unknown.slice(0, 4).join(", ")}`);

  const answer = (): string | null => {
    // A word nobody can place may change the whole question ("excluding rent"), so then it is for the model.
    if (asked.open || unknown.length || OTHER_MATHS.test(question)) return null;
    if (asked.latest && subject) {
      const last = [...about].sort((a, b) => b.date.localeCompare(a.date))[0];
      return last ? `The latest one${on}: ${one(last)}.` : null;
    }
    const range = asked.range.label;
    // Two things side by side ("food and shopping") need one line for each.
    if (names.length > 1 && !payees.length && !asked.compare && !asked.most && !asked.least)
      return [`You ${verb} ${show(sum(inside))} (${range}):`, ...names.map((n) => `${n}: ${show(sum(inside.filter((r) => r.category === n)))}`)].join("\n");
    if (asked.compare) {
      if (!asked.before || (names.length > 1 && !payees.length) || (!subject && !asked.named)) return null;
      const moved = lines.filter((l) => l.includes(", before "));
      return [
        `${asksIncome ? "Income" : "Spending"}${on} (${range}): ${show(sum(inside))}. In ${asked.before.label}: ${show(sum(before))}. That is ${changeText(sum(inside), sum(before), show)}.`,
        ...(moved.length ? ["", "What changed most:", ...moved] : []),
      ].join("\n");
    }
    if ((asked.most || asked.least) && single && inside.length) {
      const sorted = asked.least ? [...biggest].reverse() : biggest;
      const [first, ...rest] = sorted.slice(0, SHOWN);
      return [`Your ${asked.least ? "smallest" : "biggest"} payment${on} (${range}): ${one(first)}.`, ...(rest.length ? ["", "Then:", ...rest.map(one)] : [])].join("\n");
    }
    if (asked.count) return subject || single ? `${plural(inside.length, "payment")}${on} (${range}), ${show(sum(inside))} in total.` : null;
    // This month, last month and the top categories have their own quick answers.
    if (!subject && asked.named && inside.length && !asked.most && !asked.least && /\b(how much|total)\b/i.test(question) && !/\b(this|current|last|previous) month\b/i.test(question))
      return `You ${verb} ${show(sum(inside))} (${range}, ${plural(inside.length, "payment")}).`;
    if (!subject || asked.most || asked.least || !/\b(how much|what|total|did i|show|list)\b/i.test(question)) return null;
    if (!inside.length) {
      const last = [...about].sort((a, b) => b.date.localeCompare(a.date))[0];
      return `Nothing${on} (${range}).${last ? ` The latest one is from ${dayText(last.date)}.` : ""}`;
    }
    return `You ${verb} ${show(sum(inside))}${on} (${range}, ${plural(inside.length, "payment")}).`;
  };

  const text = answer();
  // Without a name, a time or a question about the change there is nothing the summary doesn't already say.
  if (!text && !(inside.length + before.length && (subject || asked.named || asked.compare || asked.open || single))) return null;
  return { answer: text, lines, exact: !!subject };
}
