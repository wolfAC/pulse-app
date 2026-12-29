import { closest, mentioned, unknownWords } from "../search/names";
import { periodsIn } from "../search/question";
import { resolvePeriod } from "./period";
import type { CalcSpec, Period } from "./spec";

export interface ReadContext {
  today: Date;
  categories: readonly string[];
  payees: readonly string[];
  /** For questions that name no period. */
  usual: Period;
}

const SMALL: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
/** Only some of the payments, by amount: the calculations have no such limit. */
const SOME_ONLY = /\b(?:over|above|under|below|beyond|(?:more|less) than|at least)\s*(?:rs\.?|inr|₹)?\s*\d/;
const NOT_A_SUM = /^\s*(?:why|will|should|can|could|explain)\b|\b(?:should i|can i|afford|how (?:can|do|could) i|next (?:day|week|month|year)|budgets?|savings? (?:rate|goals?)|loans?|emis?|debts?|owe[ds]?|lent)\b/;
const SINGLE = /\b(payments?|purchases?|transactions?|expenses?|orders?|thing|spends?|income|single)\b/;

/**
 * Turns a question into a calculation in code. It only answers when every word of the question has a place, so one it doesn't
 * fully understand goes to the model (or the summary) instead of getting a confident wrong number.
 */
export function readCalc(question: string, { today, categories, payees, usual }: ReadContext): CalcSpec | null {
  const q = question.toLowerCase().replace(/’/g, "'");
  if (NOT_A_SUM.test(q) || SOME_ONLY.test(q) || (/\bwill\b/.test(q) && !/\b(?:if|suppose)\b/.test(q))) return null;
  const all = mentioned(question, categories, payees);
  const names = { categories: closest(question, all.categories), payees: closest(question, all.payees) };
  if (names.categories.length + names.payees.length > 1) return null;
  if (unknownWords(question, [...names.categories, ...names.payees]).length) return null;

  const category = names.categories[0];
  const merchant = names.payees[0];
  const about = { ...(category ? { category } : {}), ...(merchant ? { merchant } : {}) };
  const periods = periodsIn(question, today);
  const period = periods[0] ?? usual;

  const net = /\b(net|left over|left after|remaining|kept|keep|save|saved|savings)\b/.test(q);
  const income = /\b(income|earn\w*|salary|receive[ds]?|came in|coming in|credited|got paid)\b/.test(q);
  const measure = net ? "net" : income ? "income" : "expense";
  const spending = /\b(spen[dt]\w*|expens\w*|kharcha|gave|give|pa(?:y|id)\w*|cost\w*|purchase\w*|bought|buy\w*|orders?|ordered|money|goes|transactions?|bills?|priciest|cheapest|costliest)\b/.test(q);

  const percent = /(\d+(?:\.\d+)?) ?(?:%|percent)/.exec(q)?.[1];
  const change = percent ? Number(percent) : /\bhal(?:ve|f)\b/.test(q) ? 50 : /\bdouble\b/.test(q) ? 100 : null;
  if (/\b(if|suppose)\b/.test(q)) {
    if (!category || !change || change > 1000) return null;
    const cut = /\b(cut|reduc\w*|spend less|less|lower\w*|halve|half|drop\w*|decreas\w*|fewer)\b/.test(q);
    const raise = /\b(rais\w*|ris\w*|increas\w*|double|(?:go|went|goes) up|more)\b/.test(q);
    return cut || raise ? { op: "whatif", category, direction: cut ? "cut" : "raise", percent: change, period } : null;
  }
  if (percent) return null;

  const per = (["day", "week", "month"] as const).find((unit) => new RegExp(`\\b(?:per|an?|each|every) ${unit}\\b|\\b${unit === "day" ? "daily" : `${unit}ly`}\\b`).test(q));
  const average = /\b(average\w*|avg|mean|typical(?:ly)?|normal(?:ly)?|usual(?:ly)?)\b/.test(q);
  const compares = /\b(than|versus|vs|compared?|comparison|difference|chang\w*|up on|down on|increas\w*|decreas\w*|higher|lower)\b/.test(q);

  if (/%|\b(percent|percentage|share|portion|fraction|part of|how much of)\b/.test(q)) return category && !compares && !net && !income ? { op: "share", category, period } : null;

  if (compares) {
    if (merchant || average) return null;
    const spans = (periods.length === 1 && /^last_(week|month|year)$/.test(String(period)) ? [period, String(period).replace("last", "this") as Period] : periods).map((p) => ({ p, range: resolvePeriod(p, today) }));
    if (spans.length !== 2 || !spans[0].range || !spans[1].range) return null;
    const [earlier, later] = spans.sort((a, b) => a.range!.from.localeCompare(b.range!.from));
    return { op: "change", measure, ...about, period: later.p, versus: earlier.p };
  }
  if (periods.length > 1) return null;
  if (average || per) return { op: "avg", measure, ...about, period, ...(per ? { per } : {}) };

  const most = /\b(top|most|biggest|largest|highest|priciest|costliest|max(?:imum)?)\b/.test(q);
  const least = /\b(smallest|lowest|cheapest|least|min(?:imum)?)\b/.test(q);
  const where = /\bwhere\b.*\b(?:money|spend\w*)\b/.test(q);
  if ((most || where) && !net) {
    const by = /\b(?:which|what|expensive|biggest|highest|spending) days?\b/.test(q)
      ? "day"
      : /\b(merchants?|shops?|stores?|payees?|places?|people|persons?|apps?)\b/.test(q) || /^\s*who\b/.test(q)
        ? "merchant"
        : /\bcategor|\bsources?\b|\bwhere\b|\bwhat do i spend\b.*\bon\b/.test(q)
          ? "category"
          : null;
    if (by) {
      if (category || merchant) return null;
      const said = /\b([1-9]\d*|one|two|three|four|five)\b(?! (?:days?|weeks?|months?|years?))/.exec(q)?.[1];
      const n = said ? (SMALL[said] ?? Number(said)) : /\bwhere\b|\b(?:categories|merchants|shops|stores|payees|places|people|apps|days|sources)\b/.test(q) ? undefined : 1;
      if (n && n > 5) return null;
      return { op: "top", by, measure: income ? "income" : "expense", period, ...(n ? { n } : {}) };
    }
  }
  if ((most || least) && !net) return SINGLE.test(q) || category || merchant ? { op: least ? "min" : "max", measure, ...about, period } : null;
  if (/\b(how many|how often|number of|count)\b/.test(q)) return { op: "count", measure: net ? "expense" : measure, ...about, period };
  if (!net && !income && !spending && !category && !merchant && !/\btotal\b/.test(q)) return null;
  return { op: "sum", measure, ...about, period };
}
