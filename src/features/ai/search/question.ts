import { type DayRange, resolvePeriod } from "../calc/period";
import type { Period } from "../calc/spec";

/**
 * Reads what a question asks for, in code: which days, what to compare them with and what to look for. The search then
 * works on the stored records, and the model only gets what was found (or isn't needed at all).
 */
export interface Asked {
  words: string[];
  /** The days asked about; the default when none were named. */
  range: DayRange;
  /** True when the question named the days itself. */
  named: boolean;
  /** What to compare with: named in the question, or the period before. */
  before: DayRange | null;
  compare: boolean;
  /** "Why", "explain" and the like want words, so the answer is written by the model. */
  open: boolean;
  most: boolean;
  least: boolean;
  count: boolean;
  average: boolean;
  latest: boolean;
}

/** What a search came back with. */
export interface Found {
  /** The whole answer, when the figures say it all and no model is needed. */
  answer: string | null;
  /** The figures as short lines: the facts for the model, and what the person can check under its answer. */
  lines: string[];
  /** The words nobody could place, such as something that is not in the records. */
  unknown?: string[];
  /** True when the question named something in the records, such as a category, so it can only be about these. */
  exact?: boolean;
}

export const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
/** "May" and "march" are also ordinary words, so those need "in", "since" and the like in front. */
const MONTH_NAMED = new RegExp(`(\\b(?:in|for|during|of|since|to|with|than|and|from|vs|versus|compare|between|last|this) )?\\b${MONTH}\\b(?:,? (20\\d\\d))?`, "g");

export const wordsOf = (s: string): string[] => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const dayText = (day: string) => dateOf(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** The months a question names, in the order it names them. Without a year it is the latest one that has begun. */
function monthsIn(q: string, today: Date): Period[] {
  return [...q.matchAll(MONTH_NAMED)].filter(([, lead, name]) => lead || !/^(may|mar(ch)?)$/.test(name)).map((match) => {
    const m = MONTHS.findIndex((name) => name.startsWith(match[2].slice(0, 3)));
    const year = match[3] ?? /\b(20\d\d)\b/.exec(q)?.[1] ?? String(today.getFullYear() - (m > today.getMonth() ? 1 : 0));
    return { month: `${year}-${pad(m + 1)}` };
  });
}

const ORD = "(\\d{1,2})(?:st|nd|rd|th)?";
/** Single days: "5 November", "1st of September to 15th October", "November 5". */
function daysIn(q: string, today: Date): Period[] {
  const dates = [...q.matchAll(new RegExp(`\\b${ORD} (?:of )?${MONTH}\\b(?:,? (20\\d\\d))?|\\b${MONTH} ${ORD}\\b(?!\\d)(?:,? (20\\d\\d))?`, "g"))].flatMap((x) => {
    const day = Number(x[1] ?? x[5]);
    const m = MONTHS.findIndex((name) => name.startsWith((x[2] ?? x[4]).slice(0, 3)));
    const said = x[3] ?? x[6];
    const inYear = (y: number) => new Date(y, m, day);
    const date = inYear(said ? Number(said) : inYear(today.getFullYear()) > today ? today.getFullYear() - 1 : today.getFullYear());
    return date.getMonth() === m ? [keyOf(date)] : [];
  });
  if (dates.length === 2 && dates[0] < dates[1] && !/\b(vs|versus|compare\w*|than)\b/.test(q)) return [{ from: dates[0], to: dates[1] }];
  return dates.map((d) => ({ from: d, to: d }));
}

/** Every period a question names, in its order; empty when it names none. */
export function periodsIn(question: string, today: Date): Period[] {
  const q = question.toLowerCase();
  const days = daysIn(q, today);
  if (days.length) return days;
  const found: Period[] = monthsIn(q, today);
  for (const [, which, unit] of q.matchAll(/\b(this|last|past|previous|prior|current) (year|month|week)\b/g))
    found.push(`${which === "this" || which === "current" ? "this" : "last"}_${unit}` as Period);
  if (/\btoday\b/.test(q)) found.push("today");
  if (/\byesterday\b/.test(q)) found.push("yesterday");
  if (/\b(last|past) (7|seven) days\b/.test(q)) found.push("last_7_days");
  if (/\b(last|past) (30|thirty) days\b/.test(q)) found.push("last_30_days");
  if (!found.length) for (const [year] of q.matchAll(/\b20\d\d\b/g)) found.push({ from: `${year}-01-01`, to: `${year}-12-31` });
  return found;
}

/** The same stretch of time just before: for a month or year that is still running, only as many days as have passed. */
function spanBefore(period: Period, range: DayRange, today: Date): DayRange | null {
  const from = dateOf(range.from);
  const to = dateOf(range.to);
  const shifted = (years: number, months: number): DayRange => {
    const start = new Date(from.getFullYear() - years, from.getMonth() - months, 1);
    const lastDay = new Date(to.getFullYear() - years, to.getMonth() - months + 1, 0).getDate();
    const whole = new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate() === to.getDate();
    const end = new Date(to.getFullYear() - years, to.getMonth() - months, whole ? lastDay : Math.min(to.getDate(), lastDay));
    const name = years ? String(start.getFullYear()) : start.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    return { from: keyOf(start), to: keyOf(end), label: whole ? name : `the same days of ${name}` };
  };
  if (typeof period === "object" && "month" in period) return shifted(0, 1);
  if (period === "this_month" || period === "last_month") return shifted(0, 1);
  if (period === "this_year" || period === "last_year") return shifted(1, 0);
  if (typeof period === "object" && /-01-01$/.test(period.from) && /-12-31$/.test(period.to)) return resolvePeriod({ from: `${from.getFullYear() - 1}-01-01`, to: `${from.getFullYear() - 1}-12-31` }, today);
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
  // A week that is still running is compared with the same weekdays of the week before.
  const back = period === "this_week" ? 7 : days;
  const day = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n);
  return { from: keyOf(day(from, back)), to: keyOf(day(to, back)), label: days === 1 ? "the day before" : period === "last_week" ? "the week before" : `the ${days} days before` };
}

/** The period meant when none is named: this month, or the latest month that has records. */
export function usualPeriod(rows: readonly { date: string }[], today: Date, preferred?: "last_month"): Period {
  const latest = rows.reduce((a, r) => (r.date > a ? r.date : a), "").slice(0, 7);
  return preferred ?? (latest && latest < keyOf(today).slice(0, 7) ? { month: latest } : "this_month");
}

/**
 * @param days The days there are records for ("YYYY-MM-DD"). With no period named it is this month, or the latest month
 *             that has any.
 */
export function readQuestion(question: string, days: readonly string[], today: Date, preferred?: "last_month"): Asked {
  const q = question.toLowerCase();
  const compare = /\b(compare[ds]?|comparison|versus|vs|than|more|less|difference|chang(?:e[ds]?|ing)|increas\w*|decreas\w*|grow\w*|r[io]s(?:e|ing)|drop\w*|went (?:up|down)|go(?:ing|ne)? (?:up|down)|(?:higher|lower|better|worse))\b/.test(q);
  const named = periodsIn(question, today);
  const usual = usualPeriod(days.map((date) => ({ date })), today, preferred);
  let period = named[0] ?? usual;
  let range = resolvePeriod(period, today);
  if (!range) {
    period = usual;
    range = resolvePeriod(usual, today) as DayRange;
  }
  const other = named[1] ? resolvePeriod(named[1], today) : null;
  return {
    words: wordsOf(question),
    range,
    named: named.length > 0,
    before: other && other.from !== range.from ? other : spanBefore(period, range, today),
    compare: compare || !!(other && other.from !== range.from),
    open: /^\s*(?:why|explain|tell me (?:why|about)|what caused|how come|what happened|describe|summari[sz]e)\b|\bwhy\b/i.test(question),
    most: /\b(most|biggest|largest|highest|top|max(?:imum)?|best|longest|expensive)\b/.test(q),
    least: /\b(least|smallest|lowest|min(?:imum)?|worst|shortest|cheapest)\b/.test(q),
    count: /\b(how many|how often|number of)\b/.test(q),
    average: /\b(average|avg|mean|usually|typical(?:ly)?)\b/.test(q),
    latest: /\b(when did|when was|last time|latest|most recent)\b/.test(q),
  };
}

export const within = <T extends { date: string }>(rows: readonly T[], range: DayRange): T[] => rows.filter((r) => r.date >= range.from && r.date <= range.to);

const plain = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-IN");

/** "1,500 more (50%)", "no change". */
export function changeText(now: number, before: number, show: (n: number) => string = plain): string {
  const diff = now - before;
  if (show(Math.abs(diff)) === show(0)) return "no change";
  const share = before > 0 ? ` (${Math.round((Math.abs(diff) / before) * 100)}%)` : "";
  return `${show(Math.abs(diff))} ${diff > 0 ? "more" : "less"}${share}`;
}

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
